-- PL-CU-FI: corregir una fecha de ingreso mal escrita. Con recibos vigentes la relación no la cambia; la condición deja
-- mover solo su vigencia cuando no tiene ninguno vigente (los de planillas anuladas no cuentan).
CREATE OR REPLACE FUNCTION planilla.proteger_condicion_con_recibos()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  condiciones uuid[] := ARRAY[]::uuid[];
  sin_marcas text[] := ARRAY['vigente_hasta', 'fecha_de_envio_a_dgt', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF TG_TABLE_NAME = 'condiciones' THEN
    IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - sin_marcas) = (to_jsonb(OLD) - sin_marcas) THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE'
       AND (to_jsonb(NEW) - sin_marcas - 'vigente_desde') = (to_jsonb(OLD) - sin_marcas - 'vigente_desde')
       AND NOT EXISTS (SELECT 1 FROM planilla.recibos r WHERE r.condicion_id = OLD.id AND r.vigente) THEN
      RETURN NEW;
    END IF;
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

CREATE FUNCTION planilla.proteger_relacion_con_recibos()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NEW.fecha_de_inicio IS DISTINCT FROM OLD.fecha_de_inicio
     AND EXISTS (SELECT 1 FROM planilla.recibos r WHERE r.relacion_id = OLD.id AND r.vigente) THEN
    RAISE EXCEPTION 'relacion_con_recibos' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_relacion_con_recibos() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_relacion_con_recibos BEFORE UPDATE ON "planilla"."relaciones_laborales"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_relacion_con_recibos();--> statement-breakpoint

-- Lo registrado de la persona desde que empezó la relación y antes de la fecha nueva: solo cuántos y el último día, de todas
-- las localidades y grupos (quien corrige puede no verlos). La empresa sale de `app.empresa_id`.
CREATE FUNCTION planilla.registros_antes_de(relacion uuid, fecha date)
RETURNS TABLE (total integer, ultima date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH r AS (
    SELECT rl.trabajador_id, rl.fecha_de_inicio AS desde FROM planilla.relaciones_laborales rl
     WHERE rl.id = relacion AND rl.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), dias(dia) AS (
    SELECT n.fecha FROM planilla.novedades n, r
     WHERE n.trabajador_id = r.trabajador_id AND n.estado = 'vigente' AND n.fecha >= r.desde AND n.fecha < registros_antes_de.fecha
    UNION ALL
    SELECT j.fecha FROM planilla.asistentes_de_jornada a JOIN planilla.jornadas_de_cuadrilla j ON j.id = a.jornada_id, r
     WHERE a.trabajador_id = r.trabajador_id AND a.vigente AND j.estado = 'vigente'
       AND j.fecha >= r.desde AND j.fecha < registros_antes_de.fecha
    UNION ALL
    SELECT d.fecha FROM planilla.asistencias_del_dia a JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id, r
     WHERE a.trabajador_id = r.trabajador_id AND a.vigente AND d.estado = 'vigente'
       AND d.fecha >= r.desde AND d.fecha < registros_antes_de.fecha
    UNION ALL
    SELECT p.fecha_de_aviso FROM planilla.protecciones_de_maternidad p, r
     WHERE p.trabajador_id = r.trabajador_id AND p.anulada_en IS NULL
       AND p.fecha_de_aviso >= r.desde AND p.fecha_de_aviso < registros_antes_de.fecha
    UNION ALL
    SELECT dp.fecha_de_inicio FROM planilla.descuentos_programados dp, r
     WHERE dp.trabajador_id = r.trabajador_id AND dp.clase = 'anticipo' AND dp.estado <> 'anulado'
       AND dp.fecha_de_inicio >= r.desde AND dp.fecha_de_inicio < registros_antes_de.fecha
  )
  SELECT count(*)::integer, max(dia) FROM dias;
$$;--> statement-breakpoint

-- Bloquea las planillas sin aprobar que pueden tomar a la persona (en orden de id, antes de bloquearla) y dice en qué
-- estado están los recibos vigentes de la relación y si una planilla aprobada de su grupo cubre los días que se ganan.
CREATE FUNCTION planilla.preparar_correccion_de_inicio(relacion uuid, nueva date)
RETURNS TABLE (recibo_en text, cubre boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  grupo uuid;
  desde_actual date;
BEGIN
  SELECT rl.grupo_de_pago_id, rl.fecha_de_inicio INTO grupo, desde_actual
    FROM planilla.relaciones_laborales rl WHERE rl.id = relacion AND rl.empresa_id = empresa;
  PERFORM 1 FROM planilla.planillas p
    WHERE p.empresa_id = empresa AND p.estado IN ('borrador', 'calculada')
      AND (p.grupo_de_pago_id = grupo
           OR p.id IN (SELECT rc.planilla_id FROM planilla.recibos rc WHERE rc.relacion_id = relacion))
    ORDER BY p.id FOR NO KEY UPDATE;
  RETURN QUERY SELECT
    (SELECT CASE WHEN bool_or(p.estado IN ('aprobada', 'pagada')) THEN 'aprobada'
                 WHEN count(*) > 0 THEN 'calculada' END
       FROM planilla.recibos rc JOIN planilla.planillas p ON p.id = rc.planilla_id
      WHERE rc.empresa_id = empresa AND rc.relacion_id = relacion AND rc.vigente),
    EXISTS (SELECT 1 FROM planilla.planillas p
             WHERE p.empresa_id = empresa AND p.grupo_de_pago_id = grupo AND p.estado IN ('aprobada', 'pagada')
               AND p.desde < desde_actual AND p.hasta >= nueva);
END;
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.registros_antes_de(uuid, date) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.preparar_correccion_de_inicio(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.registros_antes_de(uuid, date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.preparar_correccion_de_inicio(uuid, date) TO arrancar_app;
