-- CT-3: lo que el código revisa primero y la base deja garantizado aunque el código falle (§5.10 del diseño). Las
-- funciones corren con los permisos de quien escribe (security invoker), es decir con RLS: solo ven la empresa activa.
-- Los borrados en cascada (al borrar una partida sus líneas, o una empresa todo lo suyo) los decide quien los provoca:
-- dentro de ellos `pg_trigger_depth()` pasa de 1 y los disparadores de borrado los dejan seguir.

-- Las líneas solo se tocan mientras la partida es borrador.
CREATE OR REPLACE FUNCTION contabilidad.lineas_solo_en_borrador() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad
AS $$
DECLARE
  partida uuid;
  estado_de_la_partida text;
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  FOR partida IN
    SELECT DISTINCT id FROM (
      SELECT CASE WHEN TG_OP <> 'INSERT' THEN OLD.partida_id END AS id
      UNION ALL
      SELECT CASE WHEN TG_OP <> 'DELETE' THEN NEW.partida_id END
    ) ids WHERE id IS NOT NULL
  LOOP
    SELECT p.estado INTO estado_de_la_partida FROM contabilidad.partidas p WHERE p.id = partida FOR SHARE;
    IF estado_de_la_partida IS NOT NULL AND estado_de_la_partida <> 'borrador' THEN
      RAISE EXCEPTION 'Las líneas de una partida solo se tocan mientras es borrador' USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER lineas_solo_en_borrador
BEFORE INSERT OR UPDATE OR DELETE ON contabilidad.lineas_de_partida
FOR EACH ROW EXECUTE FUNCTION contabilidad.lineas_solo_en_borrador();
--> statement-breakpoint

-- Al contabilizar: dos líneas o más, Debe igual a Haber, total correcto, cuentas de detalle y activas, período abierto.
CREATE OR REPLACE FUNCTION contabilidad.partida_al_contabilizar() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad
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
  WHERE l.partida_id = NEW.id AND (NOT c.es_de_detalle OR NOT c.activo);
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
CREATE TRIGGER partida_al_contabilizar
BEFORE UPDATE OF estado ON contabilidad.partidas
FOR EACH ROW WHEN (NEW.estado = 'contabilizada' AND OLD.estado IS DISTINCT FROM 'contabilizada')
EXECUTE FUNCTION contabilidad.partida_al_contabilizar();
--> statement-breakpoint

-- Lo contabilizado no cambia: solo pasa a anulada (con el período abierto) y lo anulado ya no se toca. Una anulada
-- nunca nace de un borrador. Lo único que cambia al anular es el estado y los tres datos de la anulación.
CREATE OR REPLACE FUNCTION contabilidad.partida_inmutable() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad
AS $$
DECLARE
  ajeno CONSTANT text[] := ARRAY['actualizado_en', 'actualizado_por'];
  de_la_anulacion CONSTANT text[] := ARRAY['estado', 'anulada_en', 'anulada_por', 'motivo_de_anulacion'];
  estado_del_periodo text;
BEGIN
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
--> statement-breakpoint
CREATE TRIGGER partida_inmutable
BEFORE UPDATE ON contabilidad.partidas
FOR EACH ROW EXECUTE FUNCTION contabilidad.partida_inmutable();
--> statement-breakpoint

-- Solo se borra un borrador (o una por aprobar): corregir, no borrar (C. Com. art. 373).
CREATE OR REPLACE FUNCTION contabilidad.partida_solo_se_borra_en_borrador() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad
AS $$
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  IF OLD.estado NOT IN ('borrador', 'por_aprobar') THEN
    RAISE EXCEPTION 'Una partida contabilizada o anulada no se borra: se anula o se reversa' USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER partida_solo_se_borra_en_borrador
BEFORE DELETE ON contabilidad.partidas
FOR EACH ROW EXECUTE FUNCTION contabilidad.partida_solo_se_borra_en_borrador();
--> statement-breakpoint

-- Un período definitivo no vuelve atrás, y no se cierra un mes con uno anterior del mismo ejercicio abierto.
CREATE OR REPLACE FUNCTION contabilidad.periodo_al_cambiar() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, contabilidad
AS $$
BEGIN
  IF OLD.estado = 'definitivo' THEN
    RAISE EXCEPTION 'Un período definitivo no se modifica' USING ERRCODE = 'check_violation';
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
--> statement-breakpoint
CREATE TRIGGER periodo_al_cambiar
BEFORE UPDATE ON contabilidad.periodos
FOR EACH ROW EXECUTE FUNCTION contabilidad.periodo_al_cambiar();
--> statement-breakpoint

-- La auditoría de las partidas y de los períodos no se depura mientras exista la empresa (catálogo de la migración 0024
-- del core): C. Com. arts. 368, 373 y 376; C. Trib. arts. 47 y 112. Corre como dueño, así que puede escribir en el
-- catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('contabilidad.partidas', 'Lo anulado, reversado o eliminado de la contabilidad se explica mientras no prescriba la obligación (C. Com. arts. 368, 373 y 376; C. Trib. arts. 47 y 112)'),
  ('contabilidad.periodos', 'Cerrar y reabrir períodos contables cambia lo que se pudo escribir en los libros (C. Com. arts. 368, 373 y 376; C. Trib. arts. 47 y 112)')
ON CONFLICT DO NOTHING;
