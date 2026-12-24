-- PL-EMB-1, paso 2 (docs/modulos/diseno-planilla.md §43.4 y §43.10): cada embargo con su fila en
-- `ordenes_de_embargo`. Primero se rellena la de los que ya existen; después la base la exige. Corre como el dueño.

-- Las órdenes que ya existían: sin inventar datos (`por_completar`), con la referencia que Contabilidad ya vio y con quien
-- registró el descuento como quien fijó el receptor (nulo si no se sabe). Si dos referencias chocan en una empresa, la
-- registrada después recibe 12 cifras y se informa.
CREATE FUNCTION planilla.rellenar_ordenes_de_embargo()
RETURNS integer LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  creadas integer;
  alargadas integer;
BEGIN
  WITH faltan AS (
    SELECT d.id, d.empresa_id, d.localidad_id, d.grupo_de_pago_id, d.creado_por, d.creado_en,
           upper(encode(sha256(convert_to('embargo:' || d.id::text, 'UTF8')), 'hex')) AS huella
      FROM planilla.descuentos_programados d
     WHERE d.clase IN ('embargo_alimentos', 'embargo_comun')
       AND NOT EXISTS (SELECT 1 FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = d.id)
  ), numeradas AS (
    SELECT f.*, row_number() OVER (PARTITION BY f.empresa_id, left(f.huella, 8) ORDER BY f.creado_en, f.id) > 1
             OR EXISTS (SELECT 1 FROM planilla.ordenes_de_embargo o
                         WHERE o.empresa_id = f.empresa_id AND o.referencia = 'EMB-' || left(f.huella, 8)) AS choca
      FROM faltan f
  ), nuevas AS (
    INSERT INTO planilla.ordenes_de_embargo
      (empresa_id, descuento_id, localidad_id, grupo_de_pago_id, referencia, por_completar, receptor_fijado_por, creado_por)
    SELECT n.empresa_id, n.id, n.localidad_id, n.grupo_de_pago_id,
           'EMB-' || left(n.huella, CASE WHEN n.choca THEN 12 ELSE 8 END), true, n.creado_por, n.creado_por
      FROM numeradas n
    RETURNING length(referencia) > 12 AS larga
  )
  SELECT count(*), count(*) FILTER (WHERE larga) INTO creadas, alargadas FROM nuevas;
  IF alargadas > 0 THEN
    RAISE NOTICE '% orden(es) de embargo recibieron una referencia de 12 cifras porque la de 8 chocaba', alargadas;
  END IF;
  RETURN creadas;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.rellenar_ordenes_de_embargo() FROM PUBLIC;
--> statement-breakpoint
-- En la migración no hay usuario: la autoría y la entrega se copian, no las ponen los disparadores.
ALTER TABLE planilla.ordenes_de_embargo DISABLE TRIGGER fijar_autoria_de_embargo;
--> statement-breakpoint
ALTER TABLE planilla.ordenes_de_embargo DISABLE TRIGGER proteger_entrega_ordenada;
--> statement-breakpoint
SELECT planilla.rellenar_ordenes_de_embargo();
--> statement-breakpoint
ALTER TABLE planilla.ordenes_de_embargo ENABLE TRIGGER fijar_autoria_de_embargo;
--> statement-breakpoint
ALTER TABLE planilla.ordenes_de_embargo ENABLE TRIGGER proteger_entrega_ordenada;
--> statement-breakpoint
-- Disparador 5 (reemplaza al de 0129): además, ninguna orden nueva ni ya completa queda `por_completar`, y respeta a quien
-- anota `anotar_quien_fijo_el_beneficiario` (solo desde otro disparador: la aplicación no escribe esa columna).
CREATE OR REPLACE FUNCTION planilla.proteger_entrega_ordenada()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  cambia boolean;
  pidio uuid;
  tipo_revisado text;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados WHERE id = NEW.descuento_id AND empresa_id = NEW.empresa_id;
  IF d.id IS NULL OR d.clase NOT IN ('embargo_alimentos', 'embargo_comun') THEN
    RAISE EXCEPTION 'orden_solo_de_embargo' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.por_completar THEN
    IF TG_OP = 'INSERT' THEN RAISE EXCEPTION 'orden_incompleta' USING ERRCODE = 'AR010'; END IF;
    IF NOT OLD.por_completar THEN RAISE EXCEPTION 'orden_incompleta' USING ERRCODE = 'AR010'; END IF;
  END IF;
  cambia := TG_OP = 'INSERT';
  IF NOT cambia THEN
    cambia := (NEW.entrega_ordenada, NEW.receptor_ordenado, NEW.cuenta_de_entrega)
      IS DISTINCT FROM (OLD.entrega_ordenada, OLD.receptor_ordenado, OLD.cuenta_de_entrega);
  END IF;
  IF cambia AND NEW.entrega_ordenada = 'al_beneficiario' THEN
    NEW.receptor_ordenado := (SELECT left(t.nombre_mostrar, 150) FROM terceros.terceros t
                               WHERE t.id = d.beneficiario_tercero_id AND t.cuenta_id = d.cuenta_id);
  END IF;
  IF TG_OP = 'INSERT' THEN RETURN NEW; END IF;
  cambia := (NEW.entrega_ordenada, NEW.receptor_ordenado, NEW.cuenta_de_entrega)
    IS DISTINCT FROM (OLD.entrega_ordenada, OLD.receptor_ordenado, OLD.cuenta_de_entrega);
  pidio := planilla.autorizacion_exacta(d.id, 'cambiar_entrega', to_jsonb(OLD), to_jsonb(NEW));
  IF cambia AND pidio IS NULL AND planilla.descuento_aplicado(d.id) THEN
    RAISE EXCEPTION 'entrega_sin_autorizar' USING ERRCODE = 'AR010';
  END IF;
  IF planilla.hay_dinero_comun_sin_entregar(d.trabajador_id) THEN
    FOREACH tipo_revisado IN ARRAY ARRAY['corregir_alcance', 'corregir_alimentos_atrasados'] LOOP
      IF EXISTS (SELECT 1 FROM unnest(planilla.columnas_de_autorizacion(tipo_revisado)) c
                  WHERE to_jsonb(OLD) -> c IS DISTINCT FROM to_jsonb(NEW) -> c)
         AND planilla.autorizacion_exacta(d.id, tipo_revisado, to_jsonb(OLD), to_jsonb(NEW)) IS NULL THEN
        RAISE EXCEPTION 'datos_de_alimentos_sin_autorizar' USING ERRCODE = 'AR010';
      END IF;
    END LOOP;
  END IF;
  IF pg_trigger_depth() > 1 AND NEW.receptor_fijado_por IS DISTINCT FROM OLD.receptor_fijado_por THEN
    RETURN NEW;
  END IF;
  NEW.receptor_fijado_por := CASE WHEN cambia THEN coalesce(pidio, nullif(current_setting('app.usuario_id', true), '')::uuid) ELSE OLD.receptor_fijado_por END;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- Disparador 5, segunda función: cambiar el beneficiario del descuento cambia quién fijó el receptor y, si se entrega al
-- beneficiario, el nombre guardado.
CREATE FUNCTION planilla.anotar_quien_fijo_el_beneficiario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  UPDATE planilla.ordenes_de_embargo o
     SET receptor_fijado_por = coalesce(nullif(current_setting('app.usuario_id', true), '')::uuid, o.receptor_fijado_por),
         receptor_ordenado = CASE WHEN o.entrega_ordenada = 'al_beneficiario'
           THEN (SELECT left(t.nombre_mostrar, 150) FROM terceros.terceros t
                  WHERE t.id = NEW.beneficiario_tercero_id AND t.cuenta_id = NEW.cuenta_id)
           ELSE o.receptor_ordenado END
   WHERE o.descuento_id = NEW.id AND o.empresa_id = NEW.empresa_id;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.anotar_quien_fijo_el_beneficiario() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER anotar_quien_fijo_el_beneficiario AFTER UPDATE OF beneficiario_tercero_id ON planilla.descuentos_programados
  FOR EACH ROW WHEN (NEW.clase IN ('embargo_alimentos', 'embargo_comun')
    AND OLD.beneficiario_tercero_id IS DISTINCT FROM NEW.beneficiario_tercero_id)
  EXECUTE FUNCTION planilla.anotar_quien_fijo_el_beneficiario();
--> statement-breakpoint
-- Disparador 1 (reemplaza al de 0129): en el descuento, la hora es la de la fila y no la de la transacción, o lo
-- importado junto perdería su orden de registro (PL-ORD). En las demás tablas sigue siendo la de la transacción, que es
-- con la que se sabe qué se escribió junto.
CREATE OR REPLACE FUNCTION planilla.fijar_autoria_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
BEGIN
  IF usuario IS NULL THEN RAISE EXCEPTION 'embargo_sin_usuario' USING ERRCODE = 'AR010'; END IF;
  NEW.creado_por := usuario;
  NEW.creado_en := CASE WHEN TG_TABLE_NAME = 'descuentos_programados' THEN clock_timestamp() ELSE now() END;
  IF TG_TABLE_NAME = 'ordenes_de_embargo' THEN NEW.receptor_fijado_por := usuario; END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- Disparador 4 (reemplaza al de 0131): además, todo embargo nuevo tiene su fila.
CREATE OR REPLACE FUNCTION planilla.verificar_alta_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = NEW.id) THEN
    RAISE EXCEPTION 'embargo_sin_orden' USING ERRCODE = 'AR010';
  END IF;
  IF planilla.necesita_alta_anterior(NEW.id) AND NOT EXISTS (
       SELECT 1 FROM planilla.autorizaciones_de_embargos a
        WHERE a.descuento_id = NEW.id AND a.tipo = 'alta_anterior') THEN
    RAISE EXCEPTION 'alta_anterior_sin_solicitar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
-- Disparador 4, lo que cruza las dos tablas: en una orden completa, los alimentos dicen desde cuándo rigen, sus atrasos
-- (`si` si y solo si el descuento tiene desde cuándo) y si alcanzan lo retenido; lo común no lleva nada de eso.
CREATE FUNCTION planilla.verificar_datos_de_la_orden()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  orden uuid := coalesce(to_jsonb(NEW) ->> 'descuento_id', to_jsonb(NEW) ->> 'id')::uuid;
BEGIN
  IF EXISTS (
    SELECT 1 FROM planilla.ordenes_de_embargo o
      JOIN planilla.descuentos_programados d ON d.id = o.descuento_id
     WHERE o.descuento_id = orden AND NOT o.por_completar
       AND CASE WHEN d.clase = 'embargo_alimentos'
         THEN o.inicio_segun_el_oficio IS NULL OR o.trae_atrasos IS NULL OR o.alcanza_lo_retenido IS NULL
           OR (o.trae_atrasos = 'si') <> (d.alimentos_atrasados_desde IS NOT NULL)
         ELSE num_nonnulls(o.inicio_segun_el_oficio, o.rige_desde, o.trae_atrasos, o.monto_de_atrasos,
           o.alcanza_lo_retenido) > 0 END) THEN
    RAISE EXCEPTION 'datos_de_alimentos_no_concuerdan' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_datos_de_la_orden() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_datos_de_la_orden AFTER INSERT OR UPDATE ON planilla.ordenes_de_embargo
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_datos_de_la_orden();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_datos_de_la_orden AFTER UPDATE OF alimentos_atrasados_desde ON planilla.descuentos_programados
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.clase IN ('embargo_alimentos', 'embargo_comun'))
  EXECUTE FUNCTION planilla.verificar_datos_de_la_orden();
--> statement-breakpoint
-- La referencia de cada embargo para los eventos contables, sin depender del alcance de quien aprueba o anula. Es opaca:
-- no dice de quién es ni por qué.
CREATE FUNCTION planilla.referencias_de_embargo(ordenes uuid[])
RETURNS TABLE (descuento_id uuid, referencia text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT o.descuento_id, o.referencia FROM planilla.ordenes_de_embargo o
   WHERE o.descuento_id = ANY (ordenes) AND o.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.referencias_de_embargo(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.referencias_de_embargo(uuid[]) TO arrancar_app;
