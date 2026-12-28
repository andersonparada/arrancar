-- PL-EMB-2e (docs/modulos/diseno-planilla.md §43.20): el total de un embargo puede quedar por debajo de lo ya retenido
-- cuando el oficio siempre lo dijo, y solo con la corrección que autoriza otra persona en esta misma transacción. Lo que
-- pasa del total se mide y se devuelve como lo retenido de más. Los demás descuentos y la edición directa, como antes.
CREATE OR REPLACE FUNCTION planilla.proteger_monto_total_cobrado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  cobrado numeric;
BEGIN
  SELECT
    (SELECT coalesce(sum(l.monto), 0)
       FROM planilla.lineas_de_recibo l
       JOIN planilla.recibos rc ON rc.id = l.recibo_id
       JOIN planilla.planillas p ON p.id = rc.planilla_id
      WHERE l.descuento_programado_id = OLD.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada'))
    + (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
         FROM planilla.abonos_y_reintegros a
        WHERE a.descuento_id = OLD.id AND a.estado = 'vigente')
    INTO cobrado;
  IF NEW.monto_total < cobrado AND NOT (
       OLD.clase IN ('embargo_alimentos', 'embargo_comun')
       AND planilla.autorizacion_exacta(OLD.id, 'corregir_lo_que_pide', to_jsonb(OLD), to_jsonb(NEW)) IS NOT NULL) THEN
    RAISE EXCEPTION 'monto_total_menor_que_lo_cobrado' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- Sobre una orden anulada solo se autoriza confirmar que su anulación fue un error de registro, o quitar una
-- autorización sin usar. Lo demás que esperaba se rechaza al anular; esto impide autorizarlo de todos modos.
CREATE FUNCTION planilla.proteger_autorizacion_de_orden_anulada()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF (NEW.tipo = 'anular' AND NEW.cambio IS NULL) OR NEW.tipo = 'quitar_autorizacion' THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM planilla.descuentos_programados d
              WHERE d.id IN (NEW.descuento_id, NEW.orden_destino_id) AND d.estado = 'anulado') THEN
    RAISE EXCEPTION 'autorizacion_de_orden_anulada' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_autorizacion_de_orden_anulada() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_autorizacion_de_orden_anulada BEFORE UPDATE OF estado ON planilla.autorizaciones_de_embargos
  FOR EACH ROW WHEN (OLD.estado = 'solicitada' AND NEW.estado = 'autorizada')
  EXECUTE FUNCTION planilla.proteger_autorizacion_de_orden_anulada();
