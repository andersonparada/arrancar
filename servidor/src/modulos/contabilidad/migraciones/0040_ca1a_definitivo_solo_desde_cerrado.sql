-- CA-1a: un período solo queda definitivo si antes estaba cerrado (cierre anual, §3.3). Lo demás no cambia.
CREATE OR REPLACE FUNCTION contabilidad.periodo_al_cambiar() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
BEGIN
  IF OLD.estado = 'definitivo' THEN
    RAISE EXCEPTION 'Un período definitivo no se modifica' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.estado = 'definitivo' AND OLD.estado <> 'cerrado' THEN
    RAISE EXCEPTION 'Solo un período cerrado queda definitivo' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.estado = 'abierto' AND NEW.estado = 'cerrado' AND EXISTS (
    SELECT 1 FROM contabilidad.periodos p
    WHERE p.empresa_id = NEW.empresa_id AND p.ejercicio = NEW.ejercicio AND p.mes < NEW.mes AND p.estado = 'abierto'
  ) THEN
    RAISE EXCEPTION 'Cierre primero los meses anteriores del ejercicio' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
