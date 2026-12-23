-- PL-8g (§37.20 E): entregas de anticipos, anulación de condonaciones, anticipo registrado por error y reintegro por pagar.
UPDATE planilla.descuentos_programados d
   SET anulado_por_error = true
 WHERE d.estado = 'anulado' AND d.clase = 'deuda_con_el_patrono'
   AND EXISTS (
     SELECT 1 FROM core.auditoria a
      WHERE a.recurso = 'planilla.descuentos' AND a.registro_id = d.id::text AND a.accion = 'anular'
        AND a.anterior ->> 'errorDeRegistro' = 'true');
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_descuento_aplicado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
DECLARE
  libres text[] := ARRAY['estado', 'motivo', 'cubierto_en_planilla_id', 'localidad_id', 'grupo_de_pago_id',
                         'causa_del_cierre', 'abono_que_cerro_id', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) AND NOT (NEW.estado = 'anulado' AND OLD.estado <> 'anulado') THEN
    RETURN NEW;
  END IF;
  IF NOT planilla.descuento_aplicado(OLD.id) THEN RETURN NEW; END IF;
  -- Lo único que cambia de un descuento aplicado: el monto que una condonación al corregir le había quitado y que se
  -- anula en esta misma transacción.
  IF NEW.estado <> 'anulado'
     AND (to_jsonb(NEW) - libres - 'monto_total') = (to_jsonb(OLD) - libres - 'monto_total')
     AND NEW.monto_total = OLD.monto_total + (
       SELECT sum(c.monto) FROM planilla.condonaciones c
        WHERE c.descuento_id = OLD.id AND c.origen = 'corregir' AND c.estado = 'anulada' AND c.anulada_en = now()) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'descuento_con_aplicaciones' USING ERRCODE = 'AR010';
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_causa_del_cierre()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF (NEW.anulado_por_error, NEW.dinero_de_la_caja, NEW.corregido_en_descuento_id)
       IS DISTINCT FROM (OLD.anulado_por_error, OLD.dinero_de_la_caja, OLD.corregido_en_descuento_id)
     AND NOT (NEW.estado = 'anulado' AND OLD.estado <> 'anulado') THEN
    RAISE EXCEPTION 'causa_del_cierre_fija' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.estado = OLD.estado THEN
    IF NEW.causa_del_cierre IS DISTINCT FROM OLD.causa_del_cierre
       OR NEW.abono_que_cerro_id IS DISTINCT FROM OLD.abono_que_cerro_id THEN
      RAISE EXCEPTION 'causa_del_cierre_fija' USING ERRCODE = 'AR010';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.estado IN ('terminado', 'anulado')
     AND NOT (OLD.estado = 'terminado' AND NEW.estado = 'vigente' AND OLD.causa_del_cierre IN ('abono', 'planilla'))
     AND NOT (NEW.estado = 'vigente' AND NOT OLD.anulado_por_error AND EXISTS (
       SELECT 1 FROM planilla.condonaciones c
        WHERE c.descuento_id = OLD.id AND c.estado = 'anulada' AND c.anulada_en = now()
          AND ((OLD.causa_del_cierre = 'condonacion' AND c.origen = 'terminar')
            OR (OLD.causa_del_cierre = 'anulacion' AND c.origen = 'anular')))) THEN
    RAISE EXCEPTION 'descuento_cerrado_no_se_reabre' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.causa_del_cierre = 'abono' AND NOT EXISTS (
       SELECT 1 FROM planilla.abonos_y_reintegros b
        WHERE b.id = NEW.abono_que_cerro_id AND b.descuento_id = NEW.id AND b.estado = 'vigente') THEN
    RAISE EXCEPTION 'causa_del_cierre_sin_abono' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION planilla.finiquito_tomo_la_relacion_del_descuento(descuento uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados d
      JOIN planilla.recibos rc ON rc.trabajador_id = d.trabajador_id AND rc.empresa_id = d.empresa_id AND rc.vigente
      JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.tipo = 'finiquito' AND p.estado IN ('aprobada', 'pagada')
     WHERE d.id = descuento AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND planilla.entra_al_finiquito(d.id, rc.periodo_hasta, rc.periodo_hasta));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.finiquito_tomo_la_relacion_del_descuento(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.finiquito_tomo_la_relacion_del_descuento(uuid) TO arrancar_app;
--> statement-breakpoint
CREATE FUNCTION planilla.proteger_condonacion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'vigente' THEN RAISE EXCEPTION 'condonacion_nace_vigente' USING ERRCODE = 'AR010'; END IF;
    IF EXISTS (SELECT 1 FROM planilla.abonos_y_reintegros a WHERE a.descuento_id = NEW.descuento_id AND a.estado = 'por_pagar') THEN
      RAISE EXCEPTION 'reintegro_por_pagar' USING ERRCODE = 'AR010';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.estado = OLD.estado THEN
    IF (NEW.fecha_de_anulacion, NEW.motivo_de_anulacion, NEW.anulada_por, NEW.anulada_en)
         IS DISTINCT FROM (OLD.fecha_de_anulacion, OLD.motivo_de_anulacion, OLD.anulada_por, OLD.anulada_en) THEN
      RAISE EXCEPTION 'condonacion_anulada_no_cambia' USING ERRCODE = 'AR010';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.estado = 'anulada' THEN RAISE EXCEPTION 'condonacion_anulada_no_cambia' USING ERRCODE = 'AR010'; END IF;
  IF OLD.novedad_id IS NOT NULL AND planilla.novedad_pagada(OLD.novedad_id) THEN
    RAISE EXCEPTION 'condonacion_tomada' USING ERRCODE = 'AR010';
  END IF;
  IF planilla.finiquito_tomo_la_relacion_del_descuento(OLD.descuento_id) THEN
    RAISE EXCEPTION 'condonacion_con_finiquito' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.condonaciones c
              WHERE c.descuento_id = OLD.descuento_id AND c.id <> OLD.id AND c.estado = 'vigente' AND c.creado_en > OLD.creado_en) THEN
    RAISE EXCEPTION 'condonacion_con_otra_posterior' USING ERRCODE = 'AR010';
  END IF;
  NEW.anulada_en := now();
  NEW.anulada_por := nullif(current_setting('app.usuario_id', true), '')::uuid;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_condonacion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_condonacion BEFORE INSERT OR UPDATE ON planilla.condonaciones
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_condonacion();
--> statement-breakpoint
CREATE FUNCTION planilla.verificar_condonacion_anulada()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM planilla.novedades n
              WHERE n.documento_de_origen_id = NEW.id AND n.origen = 'descuentos' AND n.estado = 'vigente') THEN
    RAISE EXCEPTION 'condonacion_anulada_con_novedades' USING ERRCODE = 'AR010';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM planilla.descuentos_programados d WHERE d.id = NEW.descuento_id AND d.estado = 'vigente') THEN
    RAISE EXCEPTION 'condonacion_anulada_sin_reabrir' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_condonacion_anulada() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_condonacion_anulada AFTER UPDATE ON planilla.condonaciones
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (OLD.estado = 'vigente' AND NEW.estado = 'anulada')
  EXECUTE FUNCTION planilla.verificar_condonacion_anulada();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_anticipo_con_movimientos()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM planilla.abonos_y_reintegros a WHERE a.descuento_id = OLD.id AND a.estado IN ('vigente', 'por_pagar')) THEN
    RAISE EXCEPTION 'anticipo_con_abonos' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.condonaciones c WHERE c.descuento_id = OLD.id AND c.estado = 'vigente') THEN
    RAISE EXCEPTION 'anticipo_con_condonacion' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER proteger_anticipo_con_movimientos ON planilla.descuentos_programados;
--> statement-breakpoint
CREATE TRIGGER proteger_anticipo_con_movimientos BEFORE UPDATE OF estado ON planilla.descuentos_programados
  FOR EACH ROW WHEN (NEW.estado = 'anulado' AND OLD.estado <> 'anulado'
    AND (NEW.anulado_por_error OR (OLD.clase = 'anticipo' AND OLD.movimiento_id IS NOT NULL)))
  EXECUTE FUNCTION planilla.proteger_anticipo_con_movimientos();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_abono_o_reintegro()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.estado = 'anulado' AND NEW.estado <> 'anulado' THEN
      RAISE EXCEPTION 'abono_o_reintegro_anulado' USING ERRCODE = 'AR010';
    END IF;
    IF OLD.estado = 'vigente' AND NEW.estado = 'por_pagar' THEN
      RAISE EXCEPTION 'reintegro_pagado_no_vuelve' USING ERRCODE = 'AR010';
    END IF;
    IF NOT (OLD.estado = 'por_pagar' AND NEW.estado = 'vigente')
       AND (NEW.forma, NEW.movimiento_id, NEW.pagado_por, NEW.fecha_de_pago)
         IS DISTINCT FROM (OLD.forma, OLD.movimiento_id, OLD.pagado_por, OLD.fecha_de_pago) THEN
      RAISE EXCEPTION 'pago_del_reintegro_fijo' USING ERRCODE = 'AR010';
    END IF;
    IF OLD.estado = 'por_pagar' AND NEW.estado = 'vigente' AND NEW.fecha_de_pago IS NULL THEN
      RAISE EXCEPTION 'reintegro_sin_pago' USING ERRCODE = 'AR010';
    END IF;
    IF NEW.tipo = 'abono' AND OLD.estado <> 'anulado' AND NEW.estado = 'anulado' AND NOT EXISTS (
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
$$;
--> statement-breakpoint
CREATE FUNCTION planilla.repartido_del_retiro(retiro uuid)
RETURNS TABLE (a_recibos numeric, a_anticipos numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
  SELECT
    (SELECT coalesce(sum(p.monto), 0) FROM planilla.pagos p
      WHERE p.retiro_id = retiro AND p.estado = 'vigente'
        AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)::numeric(14, 2),
    (SELECT coalesce(sum(e.monto), 0) FROM planilla.entregas_de_anticipos e
      WHERE e.retiro_id = retiro AND e.vigente
        AND e.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)::numeric(14, 2);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.repartido_del_retiro(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.repartido_del_retiro(uuid) TO arrancar_app;
--> statement-breakpoint
CREATE FUNCTION planilla.exigir_retiro_no_excedido(retiro uuid)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF (SELECT coalesce(sum(p.monto), 0) FROM planilla.pagos p WHERE p.retiro_id = retiro AND p.estado = 'vigente')
     + (SELECT coalesce(sum(e.monto), 0) FROM planilla.entregas_de_anticipos e WHERE e.retiro_id = retiro AND e.vigente)
     > (SELECT r.monto FROM planilla.retiros_de_efectivo r WHERE r.id = retiro) THEN
    RAISE EXCEPTION 'retiro_excedido' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.exigir_retiro_no_excedido(uuid) FROM PUBLIC;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_totales_del_pago()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
DECLARE
  revisado uuid;
  del_pago planilla.pagos%ROWTYPE;
  suma_de_recibos numeric;
BEGIN
  IF TG_TABLE_NAME = 'pagos' THEN revisado := NEW.id; ELSE revisado := NEW.pago_id; END IF;
  SELECT * INTO del_pago FROM planilla.pagos WHERE id = revisado;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF del_pago.estado <> 'vigente' THEN
    IF EXISTS (SELECT 1 FROM planilla.pagos_de_recibos WHERE pago_id = revisado AND vigente) THEN
      RAISE EXCEPTION 'pago_anulado_con_recibos_vigentes' USING ERRCODE = 'AR010';
    END IF;
    RETURN NULL;
  END IF;
  SELECT coalesce(sum(monto), 0) INTO suma_de_recibos FROM planilla.pagos_de_recibos WHERE pago_id = revisado AND vigente;
  IF suma_de_recibos <> del_pago.monto THEN
    RAISE EXCEPTION 'monto_de_pago_no_cuadra' USING ERRCODE = 'AR010';
  END IF;
  IF del_pago.retiro_id IS NOT NULL THEN PERFORM planilla.exigir_retiro_no_excedido(del_pago.retiro_id); END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.entregas_pendientes_del_retiro(retiro uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
  SELECT (
    (SELECT count(*) FROM planilla.pagos_de_recibos pr
       JOIN planilla.pagos p ON p.id = pr.pago_id
      WHERE p.retiro_id = retiro
        AND pr.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
        AND p.estado = 'vigente' AND pr.vigente AND pr.entregado_en IS NULL)
    + (SELECT count(*) FROM planilla.entregas_de_anticipos e
        WHERE e.retiro_id = retiro
          AND e.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND e.vigente AND e.entregado_en IS NULL))::integer;
$$;
--> statement-breakpoint
CREATE FUNCTION planilla.proteger_entrega_de_anticipo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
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
  IF NOT OLD.vigente AND (NEW.vigente OR NEW.entregado_en IS DISTINCT FROM OLD.entregado_en) THEN
    RAISE EXCEPTION 'entrega_quitada_no_cambia' USING ERRCODE = 'AR010';
  END IF;
  IF OLD.entregado_en IS NOT NULL
     AND (NEW.vigente, NEW.entregado_en, NEW.entregado_por, NEW.constancia)
       IS DISTINCT FROM (OLD.vigente, OLD.entregado_en, OLD.entregado_por, OLD.constancia) THEN
    RAISE EXCEPTION 'entrega_no_se_revierte' USING ERRCODE = 'AR010';
  END IF;
  IF NOT NEW.vigente AND NEW.entregado_en IS NOT NULL THEN
    RAISE EXCEPTION 'entrega_quitada_no_cambia' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_entrega_de_anticipo() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_entrega_de_anticipo BEFORE INSERT OR UPDATE ON planilla.entregas_de_anticipos
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_entrega_de_anticipo();
--> statement-breakpoint
CREATE FUNCTION planilla.verificar_entrega_de_anticipo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
DECLARE
  revisado uuid;
  d planilla.descuentos_programados%ROWTYPE;
  e planilla.entregas_de_anticipos%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME = 'entregas_de_anticipos' THEN
    revisado := NEW.descuento_id;
    IF NEW.retiro_id IS NOT NULL THEN PERFORM planilla.exigir_retiro_no_excedido(NEW.retiro_id); END IF;
  ELSE
    revisado := NEW.id;
  END IF;
  SELECT * INTO d FROM planilla.descuentos_programados WHERE id = revisado;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO e FROM planilla.entregas_de_anticipos WHERE descuento_id = revisado AND vigente;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF d.clase <> 'anticipo'
     OR (e.entregado_en IS NULL AND (d.estado <> 'por_pagar' OR d.monto_total <> e.monto))
     OR (e.entregado_en IS NOT NULL AND (d.estado = 'por_pagar' OR d.forma_de_pago IS DISTINCT FROM e.forma
                                         OR d.monto_total > e.monto)) THEN
    RAISE EXCEPTION 'entrega_no_cuadra_con_el_anticipo' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_entrega_de_anticipo() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_entrega_de_anticipo AFTER INSERT OR UPDATE ON planilla.entregas_de_anticipos
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_entrega_de_anticipo();
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_entrega_del_descuento AFTER UPDATE ON planilla.descuentos_programados
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
  WHEN (NEW.clase = 'anticipo' AND (NEW.estado, NEW.monto_total, NEW.forma_de_pago)
        IS DISTINCT FROM (OLD.estado, OLD.monto_total, OLD.forma_de_pago))
  EXECUTE FUNCTION planilla.verificar_entrega_de_anticipo();
--> statement-breakpoint
CREATE FUNCTION planilla.proteger_retiro_con_anticipos()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM planilla.entregas_de_anticipos e
              WHERE e.retiro_id = NEW.id AND e.vigente AND (NEW.estado = 'anulado' OR e.entregado_en IS NULL)) THEN
    IF NEW.estado = 'anulado' THEN RAISE EXCEPTION 'retiro_con_pagos' USING ERRCODE = 'AR010'; END IF;
    RAISE EXCEPTION 'retiro_con_entregas_pendientes' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_retiro_con_anticipos() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_retiro_con_anticipos BEFORE UPDATE OF estado ON planilla.retiros_de_efectivo
  FOR EACH ROW WHEN (OLD.estado = 'abierto' AND NEW.estado <> 'abierto')
  EXECUTE FUNCTION planilla.proteger_retiro_con_anticipos();
--> statement-breakpoint
CREATE FUNCTION planilla.contar_documentos_repetidos(clase_buscada text, subtipo text, numero text, excluido uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer FROM planilla.descuentos_programados d
   WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.clase = clase_buscada
     AND d.subtipo_de_deuda IS NOT DISTINCT FROM subtipo
     AND d.constancia_numero IS NOT NULL AND d.estado <> 'anulado'
     AND lower(regexp_replace(d.constancia_numero, '\s+', '', 'g')) = lower(regexp_replace(numero, '\s+', '', 'g'))
     AND d.id IS DISTINCT FROM excluido;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.contar_documentos_repetidos(text, text, text, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.contar_documentos_repetidos(text, text, text, uuid) TO arrancar_app;
--> statement-breakpoint
CREATE FUNCTION planilla.condonaciones_sin_planilla(desde date, hasta date)
RETURNS TABLE (cantidad integer, monto numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer, coalesce(sum(c.monto), 0)::numeric(14, 2)
    FROM planilla.condonaciones c
   WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND c.estado = 'vigente' AND c.novedad_id IS NOT NULL AND c.fecha BETWEEN desde AND hasta
     AND NOT planilla.novedad_pagada(c.novedad_id);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.condonaciones_sin_planilla(date, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.condonaciones_sin_planilla(date, date) TO arrancar_app;
--> statement-breakpoint
CREATE FUNCTION planilla.reintegros_por_pagar_en_el_finiquito(planilla uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*) FROM planilla.abonos_y_reintegros a
    JOIN planilla.descuentos_programados d ON d.id = a.descuento_id
    JOIN planilla.recibos rc ON rc.trabajador_id = d.trabajador_id AND rc.planilla_id = planilla AND rc.vigente
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.estado = 'por_pagar' AND d.estado = 'vigente'
     AND planilla.entra_al_finiquito(d.id, rc.periodo_hasta, rc.periodo_hasta);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.reintegros_por_pagar_en_el_finiquito(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reintegros_por_pagar_en_el_finiquito(uuid) TO arrancar_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.terminar_descuentos_cubiertos(planilla uuid)
RETURNS TABLE (descuento_id uuid, anterior jsonb)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.descuentos_programados d
     SET estado = 'terminado', cubierto_en_planilla_id = planilla, causa_del_cierre = 'planilla',
         abono_que_cerro_id = NULL, actualizado_en = now()
    FROM planilla.descuentos_programados previo
   WHERE previo.id = d.id
     AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.estado = 'vigente'
     AND d.monto_total IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
        WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla AND rc.vigente)
     AND d.monto_total <= (
       SELECT coalesce(sum(l.monto), 0)
         FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
         JOIN planilla.planillas p ON p.id = rc.planilla_id
        WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada'))
       + (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
            FROM planilla.abonos_y_reintegros a
           WHERE a.descuento_id = d.id AND a.estado IN ('vigente', 'por_pagar'))
  RETURNING d.id, planilla.foto_de_descuento(previo);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.hay_reintegros_sin_respaldo(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM planilla.descuentos_programados d
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND EXISTS (
         SELECT 1 FROM planilla.lineas_de_recibo l
           JOIN planilla.recibos rc ON rc.id = l.recibo_id
          WHERE l.descuento_programado_id = d.id AND rc.planilla_id = planilla)
       AND (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
             WHERE a.descuento_id = d.id AND a.tipo = 'reintegro' AND a.estado IN ('vigente', 'por_pagar'))
         > (SELECT coalesce(sum(l.monto), 0)
              FROM planilla.lineas_de_recibo l
              JOIN planilla.recibos rc ON rc.id = l.recibo_id
              JOIN planilla.planillas p ON p.id = rc.planilla_id
             WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.id <> planilla
               AND p.estado IN ('aprobada', 'pagada')));
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.foto_de_descuento(d planilla.descuentos_programados)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla
AS $$
  WITH sumas AS (
    SELECT
      coalesce((SELECT sum(l.monto)
                  FROM planilla.lineas_de_recibo l
                  JOIN planilla.recibos rc ON rc.id = l.recibo_id
                  JOIN planilla.planillas p ON p.id = rc.planilla_id
                 WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada')), 0) AS descontado,
      coalesce((SELECT sum(a.monto) FROM planilla.abonos_y_reintegros a
                 WHERE a.descuento_id = d.id AND a.estado = 'vigente' AND a.tipo = 'abono'), 0) AS abonado,
      coalesce((SELECT sum(a.monto) FROM planilla.abonos_y_reintegros a
                 WHERE a.descuento_id = d.id AND a.estado = 'vigente' AND a.tipo = 'reintegro'), 0) AS reintegrado,
      coalesce((SELECT sum(a.monto) FROM planilla.abonos_y_reintegros a
                 WHERE a.descuento_id = d.id AND a.estado = 'por_pagar' AND a.tipo = 'reintegro'), 0) AS por_pagar
  )
  SELECT jsonb_build_object(
    'id', d.id,
    'trabajadorId', d.trabajador_id,
    'localidadId', d.localidad_id,
    'grupoDePagoId', d.grupo_de_pago_id,
    'conceptoId', d.concepto_id,
    'clase', d.clase,
    'forma', d.forma,
    'cuota', d.cuota::text,
    'porcentaje', d.porcentaje::text,
    'montoTotal', d.monto_total::text,
    'descontado', s.descontado::text,
    'abonado', s.abonado::text,
    'reintegrado', s.reintegrado::text,
    'saldo', (d.monto_total - s.descontado - s.abonado + s.reintegrado)::text,
    'fechaDeInicio', d.fecha_de_inicio,
    'juzgado', d.juzgado,
    'expediente', d.expediente,
    'fechaDeNotificacion', d.fecha_de_notificacion,
    'beneficiarioTerceroId', d.beneficiario_tercero_id,
    'autorizacionEscrita', d.autorizacion_escrita,
    'alcanzaAguinaldoYBono14', d.alcanza_aguinaldo_y_bono14,
    'incluyeBonificacion', d.incluye_bonificacion,
    'alimentosAtrasadosDesde', d.alimentos_atrasados_desde,
    'enLaLiquidacion', d.en_la_liquidacion,
    'montoEnLaLiquidacion', d.monto_en_la_liquidacion::text,
    'alcanzaIndemnizacion', d.alcanza_indemnizacion,
    'subtipoDeDeuda', d.subtipo_de_deuda,
    'constanciaTipo', d.constancia_tipo,
    'constanciaNumero', d.constancia_numero,
    'constanciaFecha', d.constancia_fecha,
    'constanciaArchivoId', d.constancia_archivo_id,
    'periodosMinimosDelPlan', d.periodos_minimos_del_plan,
    'estado', d.estado,
    'terminadoPor', CASE
      WHEN d.cubierto_en_planilla_id IS NULL THEN NULL
      WHEN d.clase IN ('embargo_alimentos', 'embargo_comun')
           AND (d.monto_total IS NULL OR d.monto_total - s.descontado - s.abonado + s.reintegrado > 0)
        THEN 'fin_de_la_relacion'
      ELSE 'cubierto' END,
    'motivo', d.motivo,
    'formaDePago', d.forma_de_pago,
    'movimientoId', d.movimiento_id,
    'pagador', d.pagador,
    'fechaDePago', d.fecha_de_pago,
    'registradoPor', d.creado_por,
    'pagadoPor', d.pagado_por,
    'reintegradoPorPagar', s.por_pagar::text,
    'anuladoPorError', d.anulado_por_error,
    'dineroDeLaCaja', d.dinero_de_la_caja,
    'corregidoEnDescuentoId', d.corregido_en_descuento_id)
  FROM sumas s;
$$;
