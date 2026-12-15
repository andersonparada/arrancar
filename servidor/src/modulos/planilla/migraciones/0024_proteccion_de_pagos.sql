-- PL-9 (docs/modulos/diseno-planilla.md §3.12, §5.19, §5.20 y §5.24): lo que Drizzle no expresa de los pagos y retiros.
-- Corre como el dueño de la base. Los disparadores que leen otras tablas son `security definer`: leen recibos, pagos y
-- retiros aunque el usuario que escribe no los vea por su alcance. El SQLSTATE `AR010` lo traduce
-- `errores-de-protecciones.ts`; el mensaje de la excepción es el código del error.

-- S16: el pago de un recibo es entero (su monto es el neto del recibo) y solo de un recibo vigente de una planilla aprobada.
CREATE FUNCTION planilla.verificar_pago_de_recibo()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  neto_del_recibo numeric;
  recibo_vigente boolean;
  estado_de_la_planilla text;
BEGIN
  SELECT r.neto, r.vigente, p.estado INTO neto_del_recibo, recibo_vigente, estado_de_la_planilla
    FROM planilla.recibos r JOIN planilla.planillas p ON p.id = r.planilla_id
   WHERE r.id = NEW.recibo_id;
  IF NEW.monto IS DISTINCT FROM neto_del_recibo THEN
    RAISE EXCEPTION 'monto_de_pago_no_cuadra' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.vigente AND (NOT recibo_vigente OR estado_de_la_planilla <> 'aprobada') THEN
    RAISE EXCEPTION 'recibo_no_pagable' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_pago_de_recibo() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER verificar_pago_de_recibo BEFORE INSERT ON "planilla"."pagos_de_recibos"
  FOR EACH ROW EXECUTE FUNCTION planilla.verificar_pago_de_recibo();--> statement-breakpoint

-- S14: la entrega marcada por el custodio no se revierte (solo se anula el pago) y un recibo de un pago anulado no vuelve
-- a valer ni cambia su entrega.
CREATE FUNCTION planilla.proteger_pago_de_recibo()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.entregado_en IS NOT NULL
     AND (NEW.entregado_en, NEW.entregado_por, NEW.constancia) IS DISTINCT FROM (OLD.entregado_en, OLD.entregado_por, OLD.constancia) THEN
    RAISE EXCEPTION 'entrega_no_se_revierte' USING ERRCODE = 'AR010';
  END IF;
  IF NOT OLD.vigente AND (NEW.vigente OR NEW.entregado_en IS DISTINCT FROM OLD.entregado_en) THEN
    RAISE EXCEPTION 'pago_anulado_no_cambia' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_pago_de_recibo() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_pago_de_recibo BEFORE UPDATE ON "planilla"."pagos_de_recibos"
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_pago_de_recibo();--> statement-breakpoint

-- S16: al confirmar la transacción, el monto de un pago vigente es la suma de sus recibos vigentes y lo repartido de un
-- retiro (sus pagos vigentes) no pasa de lo retirado.
CREATE FUNCTION planilla.verificar_totales_del_pago()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  revisado uuid;
  del_pago planilla.pagos%ROWTYPE;
  suma_de_recibos numeric;
  repartido numeric;
  retirado numeric;
BEGIN
  IF TG_TABLE_NAME = 'pagos' THEN revisado := NEW.id; ELSE revisado := NEW.pago_id; END IF;
  SELECT * INTO del_pago FROM planilla.pagos WHERE id = revisado;
  IF NOT FOUND OR del_pago.estado <> 'vigente' THEN RETURN NULL; END IF;
  SELECT coalesce(sum(monto), 0) INTO suma_de_recibos FROM planilla.pagos_de_recibos WHERE pago_id = revisado AND vigente;
  IF suma_de_recibos <> del_pago.monto THEN
    RAISE EXCEPTION 'monto_de_pago_no_cuadra' USING ERRCODE = 'AR010';
  END IF;
  IF del_pago.retiro_id IS NOT NULL THEN
    SELECT coalesce(sum(monto), 0) INTO repartido FROM planilla.pagos WHERE retiro_id = del_pago.retiro_id AND estado = 'vigente';
    SELECT monto INTO retirado FROM planilla.retiros_de_efectivo WHERE id = del_pago.retiro_id;
    IF repartido > retirado THEN RAISE EXCEPTION 'retiro_excedido' USING ERRCODE = 'AR010'; END IF;
  END IF;
  RETURN NULL;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_totales_del_pago() FROM PUBLIC;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_totales_del_pago AFTER INSERT OR UPDATE ON "planilla"."pagos"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_totales_del_pago();--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_totales_del_pago AFTER INSERT OR UPDATE ON "planilla"."pagos_de_recibos"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_totales_del_pago();--> statement-breakpoint

-- Con la RLS de localidad y grupo, quien paga solo ve parte de los recibos: esta función cuenta los de la planilla que
-- siguen pendientes de pago sin limitar por alcance, para saber si la planilla ya quedó pagada. La empresa sale de
-- `app.empresa_id`, nunca de un parámetro, y devuelve solo un número.
CREATE FUNCTION planilla.recibos_por_pagar_de_la_planilla(planilla uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer FROM planilla.recibos r
   WHERE r.planilla_id = planilla
     AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.vigente
     AND r.estado_de_pago = 'pendiente';
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.recibos_por_pagar_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.recibos_por_pagar_de_la_planilla(uuid) TO arrancar_app;--> statement-breakpoint

-- S1: de los trabajadores pedidos, los que comparten banco y número de cuenta con otro trabajador de la empresa, aunque ese
-- otro esté fuera del alcance de quien paga. Devuelve solo los ids pedidos: nunca quién es el otro ni dónde está.
CREATE FUNCTION planilla.trabajadores_con_cuenta_repetida(trabajadores uuid[])
RETURNS TABLE (trabajador_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT t.id FROM planilla.trabajadores t
   WHERE t.id = ANY (trabajadores)
     AND t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND t.banco IS NOT NULL AND t.numero_de_cuenta IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM planilla.trabajadores otro
        WHERE otro.empresa_id = t.empresa_id AND otro.id <> t.id
          AND otro.banco = t.banco AND otro.numero_de_cuenta = t.numero_de_cuenta);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.trabajadores_con_cuenta_repetida(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.trabajadores_con_cuenta_repetida(uuid[]) TO arrancar_app;--> statement-breakpoint

-- PL-9: la auditoría de los pagos y de los retiros no se depura mientras exista la empresa. Un pago anulado, un retiro con
-- faltante o la entrega del efectivo son lo que una inspección laboral o un reclamo piden demostrar (CT arts. 61 y 102).
-- Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.pagos', 'Cómo y cuándo se pagó cada sueldo, y su anulación, son prueba de pago del salario mientras exista la empresa (Código de Trabajo, arts. 61 y 102)'),
  ('planilla.retiros', 'El efectivo retirado para pagar sueldos, su entrega, sobrante y faltante deben poder demostrarse mientras exista la empresa (Código de Trabajo, arts. 61 y 102)')
ON CONFLICT DO NOTHING;
