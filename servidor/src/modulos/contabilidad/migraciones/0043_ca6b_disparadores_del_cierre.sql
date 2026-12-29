-- CA-6b: lo que la base garantiza del cierre anual aunque el código falle (`docs/modulos/planes-2026-12-28/CIERRE-ANUAL.md`
-- §3.3). Todas las funciones corren con los permisos de quien escribe (security invoker) y filtran por la empresa de la fila.

-- Un período nace abierto: su estado cambia después, y ahí lo revisan los demás disparadores.
CREATE OR REPLACE FUNCTION contabilidad.periodo_nace_abierto() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Un período nace abierto' USING ERRCODE = 'check_violation';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER periodo_nace_abierto
BEFORE INSERT ON contabilidad.periodos
FOR EACH ROW WHEN (NEW.estado <> 'abierto')
EXECUTE FUNCTION contabilidad.periodo_nace_abierto();
--> statement-breakpoint

-- Los períodos no se borran; solo se van en cascada con su empresa.
CREATE OR REPLACE FUNCTION contabilidad.periodo_no_se_borra() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Un período contable no se borra' USING ERRCODE = 'check_violation';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER periodo_no_se_borra
BEFORE DELETE ON contabilidad.periodos
FOR EACH ROW EXECUTE FUNCTION contabilidad.periodo_no_se_borra();
--> statement-breakpoint

-- Lo de la migración 0040 más: el 13 se cierra solo con las cuentas de resultados en cero al 31 de diciembre.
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

-- Una partida nace en borrador: se hace efectiva con un cambio de estado, que es lo que revisa `partida_al_contabilizar`.
CREATE OR REPLACE FUNCTION contabilidad.partida_nace_en_borrador() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Una partida nace en borrador' USING ERRCODE = 'check_violation';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER partida_nace_en_borrador
BEFORE INSERT ON contabilidad.partidas
FOR EACH ROW WHEN (NEW.estado <> 'borrador')
EXECUTE FUNCTION contabilidad.partida_nace_en_borrador();
--> statement-breakpoint

-- Lo de la migración 0006, pero el cierre y el traslado sí saldan cuentas inactivas.
CREATE OR REPLACE FUNCTION contabilidad.partida_al_contabilizar() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
DECLARE
  cantidad integer;
  suma_debe numeric;
  suma_haber numeric;
  cuentas_invalidas integer;
  estado_del_periodo text;
BEGIN
  SELECT count(*), coalesce(sum(l.debe), 0), coalesce(sum(l.haber), 0)
    INTO cantidad, suma_debe, suma_haber
  FROM contabilidad.lineas_de_partida l WHERE l.partida_id = NEW.id;
  IF cantidad < 2 THEN
    RAISE EXCEPTION 'La partida lleva al menos dos líneas' USING ERRCODE = 'check_violation';
  END IF;
  IF suma_debe <> suma_haber THEN
    RAISE EXCEPTION 'El Debe y el Haber de la partida no son iguales' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.total <> suma_debe THEN
    RAISE EXCEPTION 'El total de la partida no es la suma de su Debe' USING ERRCODE = 'check_violation';
  END IF;
  SELECT count(*) INTO cuentas_invalidas
  FROM contabilidad.lineas_de_partida l
  JOIN contabilidad.cuentas c ON c.id = l.cuenta_id AND c.empresa_id = l.empresa_id
  WHERE l.partida_id = NEW.id
    AND (NOT c.es_de_detalle OR (NOT c.activo AND NEW.tipo NOT IN ('cierre', 'traslado')));
  IF cuentas_invalidas > 0 THEN
    RAISE EXCEPTION 'Las líneas solo usan cuentas de detalle y activas' USING ERRCODE = 'check_violation';
  END IF;
  SELECT p.estado INTO estado_del_periodo FROM contabilidad.periodos p
  WHERE p.empresa_id = NEW.empresa_id AND p.ejercicio = NEW.ejercicio AND p.mes = NEW.mes FOR SHARE;
  IF estado_del_periodo IS DISTINCT FROM 'abierto' THEN
    RAISE EXCEPTION 'El período de la partida no está abierto' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

-- Lo de la migración 0009, y no se anula una partida que cite una constancia vigente: primero se anula la constancia.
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
  ELSIF NEW.estado <> 'contabilizada' THEN
    RAISE EXCEPTION 'Una partida contabilizada solo pasa a anulada' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

-- La constancia cita partidas contabilizadas de la empresa: la de cierre de su ejercicio y el traslado de uno posterior.
CREATE OR REPLACE FUNCTION contabilidad.cierre_de_ejercicio_coherente() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
BEGIN
  IF NEW.partida_de_cierre_id IS NOT NULL THEN
    PERFORM 1 FROM contabilidad.partidas p
    WHERE p.id = NEW.partida_de_cierre_id AND p.empresa_id = NEW.empresa_id AND p.estado = 'contabilizada'
      AND p.tipo = 'cierre' AND p.ejercicio = NEW.ejercicio
    FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'La constancia cita una partida de cierre contabilizada de su año' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF NEW.partida_de_traslado_id IS NOT NULL THEN
    PERFORM 1 FROM contabilidad.partidas p
    WHERE p.id = NEW.partida_de_traslado_id AND p.empresa_id = NEW.empresa_id AND p.estado = 'contabilizada'
      AND p.tipo = 'traslado' AND p.ejercicio > NEW.ejercicio
    FOR SHARE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'La constancia cita un traslado contabilizado de un año posterior' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cierre_de_ejercicio_coherente
BEFORE INSERT ON contabilidad.cierres_de_ejercicio
FOR EACH ROW EXECUTE FUNCTION contabilidad.cierre_de_ejercicio_coherente();
--> statement-breakpoint

-- La constancia no se borra (salvo con su empresa). Solo se anula, una vez, y nunca con el 13 definitivo.
CREATE OR REPLACE FUNCTION contabilidad.cierre_de_ejercicio_inmutable() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad, pg_temp
AS $$
DECLARE
  cambian CONSTANT text[] := ARRAY['anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'];
  estado_del_periodo text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF pg_trigger_depth() > 1 THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'La constancia de un cierre no se borra' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.anulado_en IS NOT NULL OR NEW.anulado_en IS NULL OR (to_jsonb(NEW) - cambian) <> (to_jsonb(OLD) - cambian) THEN
    RAISE EXCEPTION 'La constancia de un cierre solo se anula, una vez' USING ERRCODE = 'check_violation';
  END IF;
  SELECT p.estado INTO estado_del_periodo FROM contabilidad.periodos p
  WHERE p.empresa_id = OLD.empresa_id AND p.ejercicio = OLD.ejercicio AND p.mes = 13 FOR SHARE;
  IF estado_del_periodo = 'definitivo' THEN
    RAISE EXCEPTION 'El cierre de un año definitivo no se anula' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cierre_de_ejercicio_inmutable
BEFORE UPDATE OR DELETE ON contabilidad.cierres_de_ejercicio
FOR EACH ROW EXECUTE FUNCTION contabilidad.cierre_de_ejercicio_inmutable();
--> statement-breakpoint

-- Al confirmar la transacción: el 13 no está abierto si y solo si hay una constancia vigente. En `periodos` solo se
-- revisa cuando el 13 se abre o se deja de abrir, para no tocar los que ya estaban cerrados sin constancia.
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
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER ejercicio_con_constancia
AFTER UPDATE ON contabilidad.periodos
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW WHEN (NEW.mes = 13 AND (OLD.estado = 'abierto') IS DISTINCT FROM (NEW.estado = 'abierto'))
EXECUTE FUNCTION contabilidad.ejercicio_con_constancia();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER ejercicio_con_constancia
AFTER INSERT OR UPDATE OR DELETE ON contabilidad.cierres_de_ejercicio
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION contabilidad.ejercicio_con_constancia();
--> statement-breakpoint

-- Los períodos de cierre que ya no están abiertos no tienen constancia (no existía): se cuentan y no se cambian. Uno
-- cerrado se puede reabrir; uno definitivo cuenta como año cerrado. El aviso queda en el registro de PostgreSQL.
DO $$
DECLARE
  sin_constancia integer;
BEGIN
  SELECT count(*) INTO sin_constancia FROM contabilidad.periodos p
  WHERE p.mes = 13 AND p.estado <> 'abierto' AND NOT EXISTS (
    SELECT 1 FROM contabilidad.cierres_de_ejercicio c
    WHERE c.empresa_id = p.empresa_id AND c.ejercicio = p.ejercicio AND c.anulado_en IS NULL
  );
  IF sin_constancia > 0 THEN
    RAISE WARNING 'CA-6b: % período(s) de cierre no abiertos y sin constancia; no se cambian', sin_constancia;
  END IF;
END;
$$;
