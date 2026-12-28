-- GOCE-1a: un finiquito aprobado ya compensó las vacaciones de su relación; tampoco se le registra un goce después.
CREATE OR REPLACE FUNCTION planilla.proteger_goce_en_novedades()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  hasta date;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.clase <> 'monto' AND NEW.estado = 'vigente' THEN
      hasta := NEW.fecha + CASE WHEN NEW.clase = 'ausencia' THEN greatest(ceil(NEW.cantidad)::integer, 1) - 1 ELSE 0 END;
      IF planilla.esta_de_vacaciones(NEW.trabajador_id, NEW.empresa_id, NEW.fecha, hasta) THEN
        RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'fecha_en_vacaciones';
      END IF;
      IF NEW.motivo_de_ausencia = 'vacaciones'
         AND EXISTS (SELECT 1 FROM planilla.con_finiquito_aprobado(ARRAY[NEW.trabajador_id], NEW.fecha)) THEN
        RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'goce_tras_finiquito';
      END IF;
    END IF;
  -- Un finiquito aprobado ya restó el goce del derecho: anularlo lo dejaría sin pagar y sin gozar.
  ELSIF OLD.motivo_de_ausencia = 'vacaciones' AND OLD.estado = 'vigente' AND NEW.estado = 'anulada'
        AND EXISTS (SELECT 1 FROM planilla.con_finiquito_aprobado(ARRAY[OLD.trabajador_id], OLD.fecha)) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'goce_con_finiquito';
  END IF;
  RETURN NEW;
END $$;
