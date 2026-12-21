-- PL-8d (docs/modulos/diseno-planilla.md §37.13): defensa en profundidad de las dos reglas fijas de la revisión.
-- 1) Anular un abono nunca deja un saldo positivo en un descuento cerrado: el caso de uso reabre antes de anular y la base
--    rechaza (`AR010`) la anulación cuando el descuento no está vigente.
-- 2) El monto total de un descuento no baja de lo ya cobrado (planillas aprobadas, más abonos y menos reintegros vigentes).
-- Ninguna dice nada del descuento: el mensaje es solo el código.

CREATE OR REPLACE FUNCTION planilla.proteger_abono_o_reintegro()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.estado = 'anulado' AND NEW.estado <> 'anulado' THEN
      RAISE EXCEPTION 'abono_o_reintegro_anulado' USING ERRCODE = 'AR010';
    END IF;
    IF OLD.estado <> 'anulado' AND NEW.estado = 'anulado' AND NOT EXISTS (
         SELECT 1 FROM planilla.descuentos_programados d
          WHERE d.id = NEW.descuento_id AND d.estado = 'vigente') THEN
      RAISE EXCEPTION 'abono_de_descuento_cerrado' USING ERRCODE = 'AR010';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.tipo = 'abono' AND NOT EXISTS (
       SELECT 1 FROM planilla.descuentos_programados d
        WHERE d.id = NEW.descuento_id AND d.clase IN ('anticipo', 'deuda_con_el_patrono') AND d.estado = 'vigente') THEN
    RAISE EXCEPTION 'abono_de_descuento_no_condonable' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE FUNCTION planilla.proteger_monto_total_cobrado()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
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
  IF NEW.monto_total < cobrado THEN
    RAISE EXCEPTION 'monto_total_menor_que_lo_cobrado' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_monto_total_cobrado() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER proteger_monto_total_cobrado BEFORE UPDATE OF monto_total ON "planilla"."descuentos_programados"
  FOR EACH ROW WHEN (NEW.monto_total IS NOT NULL AND NEW.monto_total IS DISTINCT FROM OLD.monto_total)
  EXECUTE FUNCTION planilla.proteger_monto_total_cobrado();
