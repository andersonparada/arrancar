-- PL-4 (docs/modulos/diseno-planilla.md §3.7, §5.15 y §5.24): lo que Drizzle no expresa de planillas, recibos y novedades.
-- Corre como el dueño de la base. Los disparadores son `security definer`: leen planillas y recibos aunque el usuario que
-- escribe no los vea por su alcance (si no, un usuario con alcance parcial se saltaría la protección). El SQLSTATE `AR010`
-- lo traduce `errores-de-postgres.ts`; el mensaje de la excepción es el código del error.

-- Ninguna persona está en dos ordinarias vigentes del mismo grupo con períodos que se cruzan, ni un grupo tiene dos
-- ordinarias que se cruzan (la anulada ya no cuenta).
ALTER TABLE "planilla"."recibos" ADD CONSTRAINT "recibos_sin_traslape" EXCLUDE USING gist ("trabajador_id" WITH =, "grupo_de_pago_id" WITH =, daterange("periodo_desde", "periodo_hasta", '[]') WITH &&) WHERE ("tipo_de_planilla" = 'ordinaria' AND "vigente");--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD CONSTRAINT "planillas_sin_traslape" EXCLUDE USING gist ("grupo_de_pago_id" WITH =, daterange("desde", "hasta", '[]') WITH &&) WHERE ("tipo" = 'ordinaria' AND "estado" <> 'anulada');--> statement-breakpoint

-- Recibos, líneas, costos e intervinientes de una planilla aprobada, pagada o anulada no cambian (S1, S10). Si la planilla
-- ya no existe, se está borrando un borrador en cascada. Se revisa la planilla de la fila de antes y la de después: así no
-- se mueve un hijo de una cerrada a un borrador. Única excepción: el recibo de una cerrada cambia `vigente` (de true a
-- false, al anular) y `estado_de_pago` (al pagar).
CREATE FUNCTION planilla.planilla_cerrada_de(tabla text, fila jsonb)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  planilla_del_hijo uuid;
  estado_actual text;
BEGIN
  IF tabla IN ('recibos', 'intervinientes_de_planilla') THEN
    planilla_del_hijo := (fila ->> 'planilla_id')::uuid;
  ELSE
    SELECT r.planilla_id INTO planilla_del_hijo FROM planilla.recibos r WHERE r.id = (fila ->> 'recibo_id')::uuid;
  END IF;
  SELECT p.estado INTO estado_actual FROM planilla.planillas p WHERE p.id = planilla_del_hijo;
  RETURN estado_actual IS NOT NULL AND estado_actual NOT IN ('borrador', 'calculada');
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.planilla_cerrada_de(text, jsonb) FROM PUBLIC;--> statement-breakpoint
CREATE FUNCTION planilla.proteger_planilla_cerrada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  antes jsonb;
  despues jsonb;
  cambian_en_una_cerrada text[] := ARRAY['vigente', 'estado_de_pago', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF TG_OP <> 'INSERT' THEN antes := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN despues := to_jsonb(NEW); END IF;
  IF TG_OP = 'UPDATE' AND TG_TABLE_NAME = 'recibos' AND planilla.planilla_cerrada_de(TG_TABLE_NAME, antes)
     AND (despues - cambian_en_una_cerrada) = (antes - cambian_en_una_cerrada)
     AND ((antes ->> 'vigente') = 'true' OR (despues ->> 'vigente') = 'false') THEN
    RETURN NEW;
  END IF;
  IF (antes IS NOT NULL AND planilla.planilla_cerrada_de(TG_TABLE_NAME, antes))
     OR (despues IS NOT NULL AND planilla.planilla_cerrada_de(TG_TABLE_NAME, despues)) THEN
    RAISE EXCEPTION 'planilla_no_editable' USING ERRCODE = 'AR010';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_planilla_cerrada() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_planilla_cerrada BEFORE INSERT OR UPDATE OR DELETE ON "planilla"."recibos"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_planilla_cerrada();--> statement-breakpoint
CREATE TRIGGER proteger_planilla_cerrada BEFORE INSERT OR UPDATE OR DELETE ON "planilla"."lineas_de_recibo"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_planilla_cerrada();--> statement-breakpoint
CREATE TRIGGER proteger_planilla_cerrada BEFORE INSERT OR UPDATE OR DELETE ON "planilla"."costos_de_recibo"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_planilla_cerrada();--> statement-breakpoint
CREATE TRIGGER proteger_planilla_cerrada BEFORE INSERT OR UPDATE OR DELETE ON "planilla"."intervinientes_de_planilla"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_planilla_cerrada();--> statement-breakpoint

-- La planilla: solo se borra un borrador, solo se pasa de un estado a otro por el camino permitido, una cerrada solo
-- cambia de estado o se anula, y quien aprueba no puede ser quien intervino (S1), salvo la excepción de la empresa.
CREATE FUNCTION planilla.proteger_planilla()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  cambian_al_cerrar text[] := ARRAY['estado', 'aprobada_por', 'aprobada_en', 'motivo_bajo_minimo', 'motivo_sin_documento',
    'aprobada_por_la_misma_persona', 'anulada_por', 'anulada_en', 'fecha_de_anulacion', 'motivo_de_anulacion',
    'actualizado_en', 'actualizado_por'];
  cambian_si_esta_cerrada text[] := ARRAY['estado', 'anulada_por', 'anulada_en', 'fecha_de_anulacion',
    'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.estado NOT IN ('borrador', 'calculada') THEN RAISE EXCEPTION 'planilla_no_editable' USING ERRCODE = 'AR010'; END IF;
    RETURN OLD;
  END IF;
  IF NEW.estado <> OLD.estado AND NOT (OLD.estado || '>' || NEW.estado) = ANY (ARRAY[
       'borrador>calculada', 'borrador>anulada', 'calculada>borrador', 'calculada>aprobada', 'calculada>anulada',
       'aprobada>pagada', 'aprobada>anulada', 'pagada>aprobada']) THEN
    RAISE EXCEPTION 'planilla_no_editable' USING ERRCODE = 'AR010';
  END IF;
  IF OLD.estado IN ('aprobada', 'pagada', 'anulada')
     AND (to_jsonb(NEW) - cambian_si_esta_cerrada) <> (to_jsonb(OLD) - cambian_si_esta_cerrada) THEN
    RAISE EXCEPTION 'planilla_no_editable' USING ERRCODE = 'AR010';
  END IF;
  IF OLD.estado IN ('borrador', 'calculada') AND NEW.estado NOT IN ('borrador', 'calculada')
     AND (to_jsonb(NEW) - cambian_al_cerrar) <> (to_jsonb(OLD) - cambian_al_cerrar) THEN
    RAISE EXCEPTION 'planilla_no_editable' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.estado = 'aprobada' AND OLD.estado = 'calculada' THEN
    IF NEW.aprobada_por IS NULL THEN RAISE EXCEPTION 'planilla_no_editable' USING ERRCODE = 'AR010'; END IF;
    IF NOT NEW.aprobada_por_la_misma_persona AND EXISTS (
         SELECT 1 FROM planilla.intervinientes_de_planilla i
          WHERE i.planilla_id = NEW.id AND i.usuario_id = NEW.aprobada_por) THEN
      RAISE EXCEPTION 'interviniente_no_puede_aprobar' USING ERRCODE = 'AR010';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_planilla() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_planilla BEFORE UPDATE OR DELETE ON "planilla"."planillas"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_planilla();--> statement-breakpoint

-- Hermano (S10): una novedad tomada por una planilla aprobada o pagada no se toca; si la planilla se anuló, la novedad
-- solo puede quedar libre (`planilla_id` nulo) para tomarse en otra.
CREATE FUNCTION planilla.proteger_novedad_tomada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  estado_de_la_planilla text;
  sin_marcas text[] := ARRAY['planilla_id', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF OLD.planilla_id IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  SELECT p.estado INTO estado_de_la_planilla FROM planilla.planillas p WHERE p.id = OLD.planilla_id;
  IF estado_de_la_planilla IN ('aprobada', 'pagada') THEN
    RAISE EXCEPTION 'novedad_tomada' USING ERRCODE = 'AR010';
  END IF;
  IF estado_de_la_planilla = 'anulada' THEN
    IF TG_OP = 'DELETE' OR NEW.planilla_id IS NOT NULL OR (to_jsonb(NEW) - sin_marcas) <> (to_jsonb(OLD) - sin_marcas) THEN
      RAISE EXCEPTION 'novedad_tomada' USING ERRCODE = 'AR010';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_novedad_tomada() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_novedad_tomada BEFORE UPDATE OR DELETE ON "planilla"."novedades"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_novedad_tomada();--> statement-breakpoint

-- Hermano (S10, §21): una condición con recibos solo cambia su fin de vigencia (se pone al crear la siguiente); sus
-- conceptos y valores tampoco se tocan. Se corrige creando otra condición desde una fecha nueva.
CREATE FUNCTION planilla.proteger_condicion_con_recibos()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  condiciones uuid[] := ARRAY[]::uuid[];
  sin_marcas text[] := ARRAY['vigente_hasta', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF TG_TABLE_NAME = 'condiciones' THEN
    IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - sin_marcas) = (to_jsonb(OLD) - sin_marcas) THEN RETURN NEW; END IF;
    condiciones := ARRAY[OLD.id];
  ELSE
    IF TG_OP <> 'INSERT' THEN condiciones := condiciones || OLD.condicion_id; END IF;
    IF TG_OP <> 'DELETE' THEN condiciones := condiciones || NEW.condicion_id; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.recibos r WHERE r.condicion_id = ANY (condiciones)) THEN
    RAISE EXCEPTION 'condicion_con_recibos' USING ERRCODE = 'AR010';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_condicion_con_recibos() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_condicion_con_recibos BEFORE UPDATE OR DELETE ON "planilla"."condiciones"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_condicion_con_recibos();--> statement-breakpoint
CREATE TRIGGER proteger_condicion_con_recibos BEFORE INSERT OR UPDATE OR DELETE ON "planilla"."conceptos_de_condicion"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_condicion_con_recibos();--> statement-breakpoint

-- Auditoría permanente (catálogo de la migración 0024 del core): lo que se auditó de las planillas y de las novedades
-- no se depura mientras exista la empresa; sustenta lo pagado y lo que pide una inspección laboral (CT arts. 61 y 102).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.planillas', 'Lo que se calculó, aprobó, anuló o descartó en cada planilla sustenta lo pagado, mientras exista la empresa (Código de Trabajo, arts. 61 y 102)'),
  ('planilla.novedades', 'Las ausencias, horas, días y montos que cambian lo que cobra cada persona sustentan lo pagado, mientras exista la empresa (Código de Trabajo, arts. 61 y 102)')
ON CONFLICT DO NOTHING;
