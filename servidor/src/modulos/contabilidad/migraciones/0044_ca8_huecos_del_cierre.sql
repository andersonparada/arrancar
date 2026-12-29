-- CA-8 y CA-9a: huecos que dejó CA-6b (`docs/modulos/planes-2026-12-28/restos/CA-4-a-7.md`). Las reglas anteriores se
-- conservan; los rechazos del cierre llevan el nombre de su restricción para que el servidor los explique.

-- Lo de la migración 0043, y la llave de un período no cambia ni se reabre un mes de un año cuyo cierre no está abierto.
CREATE OR REPLACE FUNCTION contabilidad.periodo_al_cambiar() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
BEGIN
  IF OLD.estado = 'definitivo' THEN
    RAISE EXCEPTION 'Un período definitivo no se modifica' USING ERRCODE = 'check_violation';
  END IF;
  IF (NEW.empresa_id, NEW.ejercicio, NEW.mes) IS DISTINCT FROM (OLD.empresa_id, OLD.ejercicio, OLD.mes) THEN
    RAISE EXCEPTION 'Un período no cambia de empresa, de año ni de mes' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.estado = 'definitivo' AND OLD.estado <> 'cerrado' THEN
    RAISE EXCEPTION 'Solo un período cerrado queda definitivo' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.mes <> 13 AND OLD.estado <> 'abierto' AND NEW.estado = 'abierto' AND EXISTS (
    SELECT 1 FROM contabilidad.periodos p
    WHERE p.empresa_id = NEW.empresa_id AND p.ejercicio = NEW.ejercicio AND p.mes = 13 AND p.estado <> 'abierto'
  ) THEN
    RAISE EXCEPTION 'El año está cerrado: reábralo antes que sus meses'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'mes_de_un_anio_cerrado';
  END IF;
  IF OLD.estado = 'abierto' AND NEW.estado = 'cerrado' AND EXISTS (
    SELECT 1 FROM contabilidad.periodos p
    WHERE p.empresa_id = NEW.empresa_id AND p.ejercicio = NEW.ejercicio AND p.mes < NEW.mes AND p.estado = 'abierto'
  ) THEN
    RAISE EXCEPTION 'Cierre primero los meses anteriores del ejercicio' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.mes = 13 AND OLD.estado = 'abierto' AND NEW.estado = 'cerrado' AND EXISTS (
    SELECT 1
    FROM contabilidad.lineas_de_partida l
    JOIN contabilidad.partidas p ON p.id = l.partida_id AND p.empresa_id = l.empresa_id
    JOIN contabilidad.cuentas c ON c.id = l.cuenta_id AND c.empresa_id = l.empresa_id
    WHERE p.empresa_id = NEW.empresa_id AND p.estado = 'contabilizada' AND c.tipo = 'resultados'
      AND p.fecha <= make_date(NEW.ejercicio, 12, 31)
    GROUP BY l.cuenta_id
    HAVING sum(l.debe - l.haber) <> 0
  ) THEN
    RAISE EXCEPTION 'El período de cierre se cierra con las cuentas de resultados en cero' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

-- No aparece un mes nuevo en un año cerrado. Se revisa solo si la fila no existe: escribir en un período hace un
-- `insert … on conflict do nothing`, y este disparador corre antes de saber que ya estaba.
CREATE OR REPLACE FUNCTION contabilidad.mes_nuevo_de_un_anio_cerrado() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM contabilidad.periodos p
    WHERE p.empresa_id = NEW.empresa_id AND p.ejercicio = NEW.ejercicio AND p.mes = 13 AND p.estado <> 'abierto'
  ) AND NOT EXISTS (
    SELECT 1 FROM contabilidad.periodos p
    WHERE p.empresa_id = NEW.empresa_id AND p.ejercicio = NEW.ejercicio AND p.mes = NEW.mes
  ) THEN
    RAISE EXCEPTION 'El año está cerrado: no admite meses nuevos'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'mes_de_un_anio_cerrado';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER mes_nuevo_de_un_anio_cerrado
BEFORE INSERT ON contabilidad.periodos
FOR EACH ROW WHEN (NEW.mes <> 13)
EXECUTE FUNCTION contabilidad.mes_nuevo_de_un_anio_cerrado();
--> statement-breakpoint

-- Lo de la migración 0043, y la constancia nace vigente, no calla la partida de cierre del año ni cita un traslado que
-- ya cita otra. Sin partida de cierre no hay nada llevado a años anteriores.
CREATE OR REPLACE FUNCTION contabilidad.cierre_de_ejercicio_coherente() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
BEGIN
  IF NEW.anulado_en IS NOT NULL THEN
    RAISE EXCEPTION 'La constancia de un cierre nace vigente' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.partida_de_cierre_id IS NOT NULL THEN
    PERFORM 1 FROM contabilidad.partidas p
    WHERE p.id = NEW.partida_de_cierre_id AND p.empresa_id = NEW.empresa_id AND p.estado = 'contabilizada'
      AND p.tipo = 'cierre' AND p.ejercicio = NEW.ejercicio
    FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'La constancia cita una partida de cierre contabilizada de su año' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.resultado_de_anteriores <> 0 OR EXISTS (
    SELECT 1 FROM contabilidad.partidas p
    WHERE p.empresa_id = NEW.empresa_id AND p.ejercicio = NEW.ejercicio AND p.tipo = 'cierre'
      AND p.estado = 'contabilizada'
  ) THEN
    RAISE EXCEPTION 'La constancia cita la partida de cierre de su año' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.partida_de_traslado_id IS NOT NULL THEN
    PERFORM 1 FROM contabilidad.partidas p
    WHERE p.id = NEW.partida_de_traslado_id AND p.empresa_id = NEW.empresa_id AND p.estado = 'contabilizada'
      AND p.tipo = 'traslado' AND p.ejercicio > NEW.ejercicio
    FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'La constancia cita un traslado contabilizado de un año posterior' USING ERRCODE = 'check_violation';
    END IF;
    IF EXISTS (
      SELECT 1 FROM contabilidad.cierres_de_ejercicio c
      WHERE c.empresa_id = NEW.empresa_id AND c.anulado_en IS NULL
        AND c.partida_de_traslado_id = NEW.partida_de_traslado_id
    ) THEN
      RAISE EXCEPTION 'Ese traslado ya lo cita otra constancia' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

-- Lo de la migración 0043, y un traslado solo se anula al reabrir el año: lo tiene que citar una constancia anulada.
CREATE OR REPLACE FUNCTION contabilidad.partida_inmutable() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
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
    IF EXISTS (
      SELECT 1 FROM contabilidad.cierres_de_ejercicio c
      WHERE c.empresa_id = OLD.empresa_id AND c.anulado_en IS NULL
        AND OLD.id IN (c.partida_de_cierre_id, c.partida_de_traslado_id)
    ) THEN
      RAISE EXCEPTION 'La partida es de un año cerrado: se anula al reabrir el año' USING ERRCODE = 'check_violation';
    END IF;
    IF OLD.tipo = 'traslado' AND NOT EXISTS (
      SELECT 1 FROM contabilidad.cierres_de_ejercicio c
      WHERE c.empresa_id = OLD.empresa_id AND c.partida_de_traslado_id = OLD.id AND c.anulado_en IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Un traslado solo se anula al reabrir el año' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.estado <> 'contabilizada' THEN
    RAISE EXCEPTION 'Una partida contabilizada solo pasa a anulada' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

-- Lo de la migración 0043, con el nombre de su restricción.
CREATE OR REPLACE FUNCTION contabilidad.ejercicio_con_constancia() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
DECLARE
  fila record;
  cerrado boolean;
  con_constancia boolean;
BEGIN
  IF TG_OP = 'DELETE' THEN
    fila := OLD;
  ELSE
    fila := NEW;
  END IF;
  cerrado := EXISTS (
    SELECT 1 FROM contabilidad.periodos p
    WHERE p.empresa_id = fila.empresa_id AND p.ejercicio = fila.ejercicio AND p.mes = 13 AND p.estado <> 'abierto'
  );
  con_constancia := EXISTS (
    SELECT 1 FROM contabilidad.cierres_de_ejercicio c
    WHERE c.empresa_id = fila.empresa_id AND c.ejercicio = fila.ejercicio AND c.anulado_en IS NULL
  );
  IF cerrado <> con_constancia THEN
    RAISE EXCEPTION 'El período de cierre del año % va cerrado si y solo si hay constancia vigente', fila.ejercicio
      USING ERRCODE = 'check_violation', CONSTRAINT = 'ejercicio_con_constancia';
  END IF;
  RETURN NULL;
END;
$$;
