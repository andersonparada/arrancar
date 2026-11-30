-- CT-7 (P-3 b): el número de Diario lo da el cierre del mes y lo quita su reapertura. Es lo único que cambia en una
-- partida contabilizada o anulada que no sea la anulación: de nulo a un número, o de un número a nulo, sin tocar nada más y nunca en un período definitivo (su Diario ya está impreso).
-- El resto de la función es la de la migración 0006.
CREATE OR REPLACE FUNCTION contabilidad.partida_inmutable() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad
AS $$
DECLARE
  ajeno CONSTANT text[] := ARRAY['actualizado_en', 'actualizado_por'];
  de_la_anulacion CONSTANT text[] := ARRAY['estado', 'anulada_en', 'anulada_por', 'motivo_de_anulacion'];
  del_diario CONSTANT text[] := ARRAY['numero_de_diario'];
  estado_del_periodo text;
BEGIN
  IF OLD.estado IN ('contabilizada', 'anulada') AND NEW.estado = OLD.estado
     AND NEW.numero_de_diario IS DISTINCT FROM OLD.numero_de_diario
     AND (OLD.numero_de_diario IS NULL OR NEW.numero_de_diario IS NULL)
     AND (to_jsonb(NEW) - ajeno - del_diario) = (to_jsonb(OLD) - ajeno - del_diario) THEN
    SELECT p.estado INTO estado_del_periodo FROM contabilidad.periodos p
    WHERE p.empresa_id = OLD.empresa_id AND p.ejercicio = OLD.ejercicio AND p.mes = OLD.mes FOR SHARE;
    IF estado_del_periodo = 'definitivo' THEN
      RAISE EXCEPTION 'El Diario de un período definitivo no se renumera' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.estado = 'anulada' THEN
    RAISE EXCEPTION 'Una partida anulada no se modifica' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.estado IN ('borrador', 'por_aprobar') THEN
    IF NEW.estado = 'anulada' THEN
      RAISE EXCEPTION 'Solo se anula una partida contabilizada' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.estado = 'contabilizada' AND (to_jsonb(NEW) - ajeno) <> (to_jsonb(OLD) - ajeno) THEN
    RAISE EXCEPTION 'Una partida contabilizada no se modifica' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.estado = 'anulada' THEN
    IF (to_jsonb(NEW) - ajeno - de_la_anulacion) <> (to_jsonb(OLD) - ajeno - de_la_anulacion) THEN
      RAISE EXCEPTION 'Al anular una partida solo cambian los datos de la anulación' USING ERRCODE = 'check_violation';
    END IF;
    SELECT p.estado INTO estado_del_periodo FROM contabilidad.periodos p
    WHERE p.empresa_id = OLD.empresa_id AND p.ejercicio = OLD.ejercicio AND p.mes = OLD.mes FOR SHARE;
    IF estado_del_periodo IS DISTINCT FROM 'abierto' THEN
      RAISE EXCEPTION 'El período de la partida no está abierto: se reversa en vez de anular' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.estado <> 'contabilizada' THEN
    RAISE EXCEPTION 'Una partida contabilizada solo pasa a anulada' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
