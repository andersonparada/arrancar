-- PL-MES-1 (PL-8g-R corto): una entrega marcada solo se deshace con el retiro abierto. La del anticipo deja la fila sin
-- vigencia, con quién la deshizo y por qué, y conserva quién la marcó.
CREATE OR REPLACE FUNCTION planilla.proteger_entrega_de_anticipo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  estado_del_retiro text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT NEW.vigente THEN RAISE EXCEPTION 'entrega_nace_vigente' USING ERRCODE = 'AR010'; END IF;
    IF NEW.retiro_id IS NOT NULL THEN
      IF NEW.entregado_en IS NOT NULL THEN RAISE EXCEPTION 'entrega_sin_asignar' USING ERRCODE = 'AR010'; END IF;
      -- FOR SHARE: espera a quien esté liquidando o anulando el retiro.
      SELECT r.estado INTO estado_del_retiro FROM planilla.retiros_de_efectivo r WHERE r.id = NEW.retiro_id FOR SHARE;
      IF estado_del_retiro IS DISTINCT FROM 'abierto' THEN RAISE EXCEPTION 'retiro_no_abierto' USING ERRCODE = 'AR010'; END IF;
    END IF;
    RETURN NEW;
  END IF;
  IF NOT OLD.vigente
     AND (NEW.vigente, NEW.entregado_en, NEW.deshecha_en, NEW.deshecha_por, NEW.motivo_de_deshacer)
       IS DISTINCT FROM (OLD.vigente, OLD.entregado_en, OLD.deshecha_en, OLD.deshecha_por, OLD.motivo_de_deshacer) THEN
    RAISE EXCEPTION 'entrega_quitada_no_cambia' USING ERRCODE = 'AR010';
  END IF;
  IF OLD.entregado_en IS NOT NULL
     AND (NEW.vigente, NEW.entregado_en, NEW.entregado_por, NEW.constancia)
       IS DISTINCT FROM (OLD.vigente, OLD.entregado_en, OLD.entregado_por, OLD.constancia) THEN
    IF NOT (OLD.vigente AND NOT NEW.vigente AND NEW.deshecha_en IS NOT NULL AND OLD.retiro_id IS NOT NULL
            AND NEW.retiro_id = OLD.retiro_id
            AND (NEW.entregado_en, NEW.entregado_por, NEW.constancia)
              IS NOT DISTINCT FROM (OLD.entregado_en, OLD.entregado_por, OLD.constancia)) THEN
      RAISE EXCEPTION 'entrega_no_se_revierte' USING ERRCODE = 'AR010';
    END IF;
    SELECT r.estado INTO estado_del_retiro FROM planilla.retiros_de_efectivo r WHERE r.id = OLD.retiro_id FOR SHARE;
    IF estado_del_retiro IS DISTINCT FROM 'abierto' THEN RAISE EXCEPTION 'entrega_no_se_revierte' USING ERRCODE = 'AR010'; END IF;
    RETURN NEW;
  END IF;
  IF NOT NEW.vigente AND NEW.entregado_en IS NOT NULL AND OLD.vigente THEN
    RAISE EXCEPTION 'entrega_quitada_no_cambia' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_entrega_de_anticipo() FROM PUBLIC;
--> statement-breakpoint
-- Volver un anticipo a «por pagar» tampoco se hace si ya tiene abonos, reintegros o condonaciones.
DROP TRIGGER proteger_anticipo_con_movimientos ON planilla.descuentos_programados;
--> statement-breakpoint
CREATE TRIGGER proteger_anticipo_con_movimientos BEFORE UPDATE OF estado ON planilla.descuentos_programados
  FOR EACH ROW WHEN (
    (NEW.estado = 'anulado' AND OLD.estado <> 'anulado'
      AND (NEW.anulado_por_error OR (OLD.clase = 'anticipo' AND OLD.movimiento_id IS NOT NULL)))
    OR (NEW.estado = 'por_pagar' AND OLD.estado = 'vigente'))
  EXECUTE FUNCTION planilla.proteger_anticipo_con_movimientos();
--> statement-breakpoint
-- La marca de un recibo se borra entera y solo en un pago vigente con el retiro abierto.
CREATE OR REPLACE FUNCTION planilla.proteger_pago_de_recibo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  estado_del_retiro text;
BEGIN
  IF OLD.entregado_en IS NOT NULL
     AND (NEW.entregado_en, NEW.entregado_por, NEW.constancia) IS DISTINCT FROM (OLD.entregado_en, OLD.entregado_por, OLD.constancia) THEN
    IF NOT (OLD.vigente AND NEW.vigente AND NEW.entregado_en IS NULL AND NEW.entregado_por IS NULL AND NEW.constancia IS NULL) THEN
      RAISE EXCEPTION 'entrega_no_se_revierte' USING ERRCODE = 'AR010';
    END IF;
    SELECT r.estado INTO estado_del_retiro
      FROM planilla.pagos p JOIN planilla.retiros_de_efectivo r ON r.id = p.retiro_id
     WHERE p.id = OLD.pago_id AND p.estado = 'vigente'
       FOR SHARE OF r;
    IF estado_del_retiro IS DISTINCT FROM 'abierto' THEN RAISE EXCEPTION 'entrega_no_se_revierte' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF NOT OLD.vigente AND (NEW.vigente OR NEW.entregado_en IS DISTINCT FROM OLD.entregado_en) THEN
    RAISE EXCEPTION 'pago_anulado_no_cambia' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_pago_de_recibo() FROM PUBLIC;
