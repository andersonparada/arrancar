-- PL-EMB-2c (docs/modulos/diseno-planilla.md §43.19): la clase de una orden aplicada se corrige en los dos sentidos, solo
-- con la única orden de la persona; la devolución en efectivo la anula otra persona, y una devolución deja de valer con una
-- corrección posterior de su orden. Cada función reemplazada parte de su versión vigente.

-- Lo que hace falta para pedir y para autorizar un cambio de clase. Se comprueba las dos veces.
CREATE FUNCTION planilla.verificar_correccion_de_clase(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  PERFORM planilla.bloquear_retenciones(ARRAY[a.descuento_id], ARRAY[]::uuid[]);
  PERFORM planilla.verificar_cambio_de_clase(a);
  PERFORM planilla.verificar_orden_sin_companeras(a.descuento_id);
  IF EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos x
       WHERE x.descuento_id = a.descuento_id AND x.id <> a.id AND x.estado = 'solicitada'
         AND x.tipo IN ('cambiar_entrega', 'corregir_lo_que_pide', 'terminar_por_error')) THEN
    RAISE EXCEPTION 'clase_con_otra_solicitud' USING ERRCODE = 'AR010';
  END IF;
  IF planilla.hay_devolucion_sin_terminar(a.descuento_id) THEN
    RAISE EXCEPTION 'clase_con_devolucion' USING ERRCODE = 'AR010';
  END IF;
  PERFORM planilla.verificar_segunda_correccion_de_clase(a);
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_correccion_de_clase(planilla.autorizaciones_de_embargos) FROM PUBLIC;
--> statement-breakpoint
-- La clase va escrita, distinta y entre las dos de embargo, con su concepto; al pasar a alimentos, con lo que dice el oficio.
CREATE FUNCTION planilla.verificar_cambio_de_clase(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  antes text := a.cambio -> 'anterior' ->> 'clase';
  nueva text := a.cambio -> 'nuevo' ->> 'clase';
  resultado jsonb;
BEGIN
  IF antes IS NULL OR nueva IS NULL OR antes = nueva
     OR antes NOT IN ('embargo_alimentos', 'embargo_comun') OR nueva NOT IN ('embargo_alimentos', 'embargo_comun')
     OR NOT EXISTS (SELECT 1 FROM planilla.descuentos_programados d WHERE d.id = a.descuento_id AND d.clase = antes)
     OR NOT EXISTS (SELECT 1 FROM planilla.conceptos c
          WHERE c.id = (a.cambio -> 'nuevo' ->> 'concepto_id')::uuid
            AND c.naturaleza = CASE nueva WHEN 'embargo_alimentos' THEN 'embargo_alimentos' ELSE 'embargo_judicial' END) THEN
    RAISE EXCEPTION 'cambio_no_corresponde' USING ERRCODE = 'AR010';
  END IF;
  IF nueva <> 'embargo_alimentos' THEN RETURN; END IF;
  SELECT to_jsonb(o) || (a.cambio -> 'nuevo') INTO resultado
    FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = a.descuento_id;
  IF resultado ->> 'inicio_segun_el_oficio' IS NULL OR resultado ->> 'trae_atrasos' IS NULL
     OR resultado ->> 'alcanza_lo_retenido' IS NULL THEN
    RAISE EXCEPTION 'datos_de_alimentos_no_concuerdan' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_cambio_de_clase(planilla.autorizaciones_de_embargos) FROM PUBLIC;
--> statement-breakpoint
-- La única orden de la persona: ni encadenada, ni otra que corriera desde el primer período que esta retuvo, ni dinero de
-- otro embargo que unos alimentos puedan soltar. No nombra la otra orden.
CREATE FUNCTION planilla.verificar_orden_sin_companeras(la_orden uuid)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  desde date;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados x WHERE x.id = la_orden;
  IF EXISTS (SELECT 1 FROM planilla.ordenes_de_embargo o
       WHERE (o.descuento_id = d.id AND o.orden_original_id IS NOT NULL) OR o.orden_original_id = d.id) THEN
    RAISE EXCEPTION 'clase_de_orden_encadenada' USING ERRCODE = 'AR010';
  END IF;
  SELECT coalesce(min(rc.periodo_desde), d.fecha_de_inicio) INTO desde FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
   WHERE l.descuento_programado_id = d.id;
  IF EXISTS (
       SELECT 1 FROM planilla.descuentos_programados o
        WHERE o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id AND o.id <> d.id
          AND o.clase IN ('embargo_alimentos', 'embargo_comun')
          AND (planilla.orden_que_cuenta(o.id, desde) OR planilla.retenido_en_la_empresa(o.id) > 0)) THEN
    RAISE EXCEPTION 'clase_con_otra_orden' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_orden_sin_companeras(uuid) FROM PUBLIC;
--> statement-breakpoint
-- Una devolución de la orden pedida, o autorizada y con parte sin entregar (lo que va en una planilla sin aprobar no salió).
CREATE FUNCTION planilla.hay_devolucion_sin_terminar(la_orden uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.autorizaciones_de_embargos x
     WHERE x.descuento_id = la_orden AND x.tipo IN ('devolver', 'devolver_de_mas')
       AND (x.estado = 'solicitada' OR (x.estado = 'autorizada' AND x.monto > (
         SELECT coalesce(sum(r.monto), 0) FROM planilla.abonos_y_reintegros r
          WHERE r.autorizacion_id = x.id AND r.estado = 'vigente' AND (r.novedad_id IS NULL OR EXISTS (
            SELECT 1 FROM planilla.lineas_de_recibo l
              JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
              JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
             WHERE l.novedad_id = r.novedad_id))))));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_devolucion_sin_terminar(uuid) FROM PUBLIC;
--> statement-breakpoint
-- La segunda corrección de la clase pide la aclaración del juzgado, que no haya sustentado otra.
CREATE FUNCTION planilla.verificar_segunda_correccion_de_clase(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos x
       WHERE x.descuento_id = a.descuento_id AND x.id <> a.id AND x.tipo = 'corregir_clase' AND x.estado = 'autorizada') THEN
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
       WHERE r.id = a.resolucion_id AND r.descuento_id = a.descuento_id AND r.tipo = 'reduccion_o_aclaracion'
         AND r.anulada_en IS NULL AND NOT EXISTS (
           SELECT 1 FROM planilla.autorizaciones_de_embargos y
            WHERE y.resolucion_id = r.id AND y.id <> a.id AND y.tipo = 'corregir_clase' AND y.estado = 'autorizada')) THEN
    RAISE EXCEPTION 'clase_ya_corregida' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_segunda_correccion_de_clase(planilla.autorizaciones_de_embargos) FROM PUBLIC;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_autoria_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NEW.trabajador_id IS DISTINCT FROM OLD.trabajador_id
     OR NEW.creado_por IS DISTINCT FROM OLD.creado_por OR NEW.creado_en IS DISTINCT FROM OLD.creado_en
     OR (NEW.clase IS DISTINCT FROM OLD.clase
       AND (NEW.clase NOT IN ('embargo_alimentos', 'embargo_comun') OR OLD.clase NOT IN ('embargo_alimentos', 'embargo_comun')
         OR planilla.autorizacion_exacta(OLD.id, 'corregir_clase', to_jsonb(OLD), to_jsonb(NEW)) IS NULL)) THEN
    RAISE EXCEPTION 'autoria_de_embargo_fija' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_solicitud_de_embargo(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  estado_de_la_orden text;
BEGIN
  SELECT d.estado INTO estado_de_la_orden FROM planilla.descuentos_programados d
   WHERE d.id = a.descuento_id AND d.empresa_id = a.empresa_id AND d.clase IN ('embargo_alimentos', 'embargo_comun');
  IF estado_de_la_orden IS NULL THEN RAISE EXCEPTION 'orden_solo_de_embargo' USING ERRCODE = 'AR010'; END IF;
  IF a.cambio IS NOT NULL AND NOT planilla.cambio_del_tipo(a.cambio, a.tipo) THEN
    RAISE EXCEPTION 'cambio_no_corresponde' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'anular' AND (a.cambio IS NULL) <> (estado_de_la_orden = 'anulado') THEN
    RAISE EXCEPTION 'cambio_no_corresponde' USING ERRCODE = 'AR010';
  END IF;
  IF a.resolucion_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM planilla.resoluciones_de_embargos r
        WHERE r.id = a.resolucion_id AND r.empresa_id = a.empresa_id AND r.anulada_en IS NULL
          AND (r.descuento_id = a.descuento_id OR EXISTS (
            SELECT 1 FROM planilla.ordenes_de_la_resolucion n
             WHERE n.resolucion_id = r.id AND n.descuento_id = a.descuento_id))) THEN
    RAISE EXCEPTION 'resolucion_de_otra_orden' USING ERRCODE = 'AR010';
  END IF;
  IF a.linea_de_recibo_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
        WHERE l.id = a.linea_de_recibo_id AND l.empresa_id = a.empresa_id
          AND l.descuento_programado_id = a.descuento_id) THEN
    RAISE EXCEPTION 'linea_de_otra_orden' USING ERRCODE = 'AR010';
  END IF;
  IF a.deja_sin_efecto_a_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM planilla.autorizaciones_de_embargos o
        WHERE o.id = a.deja_sin_efecto_a_id AND o.empresa_id = a.empresa_id AND o.descuento_id = a.descuento_id
          AND o.tipo IN ('liberar', 'reasignar', 'devolver', 'devolver_de_mas') AND o.estado = 'autorizada') THEN
    RAISE EXCEPTION 'autorizacion_que_no_se_quita' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo IN ('liberar', 'devolver') AND planilla.orden_por_error(a.descuento_id) THEN
    RAISE EXCEPTION 'orden_por_error' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'corregir_clase' THEN PERFORM planilla.verificar_correccion_de_clase(a); END IF;
  IF a.tipo IN ('devolver', 'devolver_de_mas', 'terminar_por_error') AND EXISTS (
       SELECT 1 FROM planilla.autorizaciones_de_embargos x
        WHERE x.descuento_id = a.descuento_id AND x.id <> a.id AND x.tipo = 'corregir_clase' AND x.estado = 'solicitada') THEN
    IF a.tipo = 'terminar_por_error' THEN RAISE EXCEPTION 'clase_con_otra_solicitud' USING ERRCODE = 'AR010'; END IF;
    RAISE EXCEPTION 'devolucion_con_clase_pendiente' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'liberar' THEN PERFORM planilla.verificar_liberacion(a); END IF;
  IF a.tipo = 'reasignar' THEN PERFORM planilla.verificar_reasignacion(a); END IF;
  IF a.tipo = 'reasignar' AND a.monto + planilla.salido_de_la_linea(a.linea_de_recibo_id, NULL)
       > (SELECT l.monto FROM planilla.lineas_de_recibo l WHERE l.id = a.linea_de_recibo_id) THEN
    RAISE EXCEPTION 'liberacion_excede_la_linea' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'devolver' AND NOT EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
       WHERE r.id = a.resolucion_id AND r.destino_de_lo_retenido = 'devolver_al_trabajador') THEN
    RAISE EXCEPTION 'resolucion_no_permite_devolver' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'terminar' THEN PERFORM planilla.verificar_resolucion_de_la_ficha(a); END IF;
  IF a.tipo = 'terminar' AND EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos x
       WHERE x.descuento_id = a.descuento_id AND x.tipo = 'terminar_por_error' AND x.estado = 'solicitada') THEN
    RAISE EXCEPTION 'terminacion_ya_pendiente' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'terminar_por_error' THEN
    IF estado_de_la_orden <> 'vigente' OR NOT planilla.descuento_aplicado(a.descuento_id)
       OR a.cambio -> 'nuevo' ->> 'causa_del_cierre' IS DISTINCT FROM 'error_de_registro' THEN
      RAISE EXCEPTION 'error_solo_en_orden_aplicada' USING ERRCODE = 'AR010';
    END IF;
    IF EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos x
        WHERE x.descuento_id = a.descuento_id AND x.tipo = 'terminar' AND x.estado = 'solicitada') THEN
      RAISE EXCEPTION 'terminacion_ya_pendiente' USING ERRCODE = 'AR010';
    END IF;
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.exigir_otra_persona(a planilla.autorizaciones_de_embargos, usuario uuid)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  fijo uuid;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados WHERE id = a.descuento_id;
  IF a.tipo IN ('liberar', 'reasignar') THEN
    SELECT o.receptor_fijado_por INTO fijo FROM planilla.ordenes_de_embargo o
     WHERE o.descuento_id = coalesce(a.orden_destino_id, a.descuento_id);
    IF fijo IS NULL THEN RAISE EXCEPTION 'receptor_sin_autor' USING ERRCODE = 'AR010'; END IF;
    IF fijo = usuario THEN RAISE EXCEPTION 'fijo_el_receptor' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF a.tipo = 'corregir_clase' THEN
    SELECT coalesce(o.receptor_fijado_por, d.creado_por) INTO fijo FROM planilla.ordenes_de_embargo o
     WHERE o.descuento_id = a.descuento_id;
    IF fijo IS NULL THEN RAISE EXCEPTION 'receptor_sin_autor' USING ERRCODE = 'AR010'; END IF;
    IF fijo = usuario THEN RAISE EXCEPTION 'fijo_a_quien_recibe' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF a.creado_por = usuario
     OR EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
                 WHERE r.id = a.resolucion_id AND (r.creado_por = usuario OR r.anulada_en IS NOT NULL))
     OR (a.tipo = 'alta_anterior' AND (d.creado_por IS NULL OR d.creado_por = usuario))
     OR (a.tipo = 'anular' AND a.cambio IS NULL AND (d.anulado_por IS NULL OR d.anulado_por = usuario)) THEN
    RAISE EXCEPTION 'autoriza_otra_persona' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.revisar_al_autorizar(a planilla.autorizaciones_de_embargos)
RETURNS planilla.autorizaciones_de_embargos LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF a.tipo IN ('liberar', 'reasignar', 'terminar_por_error', 'devolver_de_mas', 'corregir_clase') THEN
    PERFORM planilla.verificar_solicitud_de_embargo(a);
    IF a.documento_revisado IS NOT TRUE THEN RAISE EXCEPTION 'falta_revisar_el_documento' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF a.tipo IN ('devolver', 'devolver_de_mas') THEN PERFORM planilla.verificar_devolucion(a); END IF;
  IF a.tipo = 'corregir_lo_que_pide' AND planilla.descuento_aplicado(a.descuento_id) THEN
    -- La pedida editando, cuando ninguna planilla la había aplicado, ya no sirve: se pide como corrección, con documento.
    IF a.documento_de_respaldo IS NULL THEN RAISE EXCEPTION 'autorizacion_desactualizada' USING ERRCODE = 'AR010'; END IF;
    IF a.documento_revisado IS NOT TRUE THEN RAISE EXCEPTION 'falta_revisar_el_documento' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF a.tipo = 'terminar' THEN PERFORM planilla.verificar_resolucion_de_la_ficha(a); END IF;
  IF a.tipo = 'cambiar_entrega' AND a.resolucion_id IS NULL AND a.documento_revisado IS NOT TRUE
     AND a.cambio -> 'anterior' ->> 'entrega_ordenada' = 'no_lo_dice' AND EXISTS (
       SELECT 1 FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = a.descuento_id AND NOT o.por_completar) THEN
    RAISE EXCEPTION 'entrega_sin_resolucion' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo IN ('liberar', 'reasignar') THEN
    SELECT o.entrega_ordenada, o.receptor_ordenado, o.cuenta_de_entrega, o.receptor_fijado_por, d.beneficiario_tercero_id
      INTO a.entrega_vista, a.receptor_visto, a.cuenta_vista, a.receptor_fijado_por_visto, a.beneficiario_visto_id
      FROM planilla.ordenes_de_embargo o JOIN planilla.descuentos_programados d ON d.id = o.descuento_id
     WHERE o.descuento_id = coalesce(a.orden_destino_id, a.descuento_id);
    IF a.entrega_vista = 'al_beneficiario'
       AND planilla.nombre_para_entregar(coalesce(a.orden_destino_id, a.descuento_id)) IS DISTINCT FROM a.receptor_visto THEN
      RAISE EXCEPTION 'liberacion_ya_no_sirve' USING ERRCODE = 'AR010';
    END IF;
  END IF;
  IF a.tipo = 'corregir_clase' THEN
    SELECT nullif(o.entrega_ordenada, 'no_lo_dice'), o.receptor_ordenado, o.cuenta_de_entrega, o.receptor_fijado_por,
           d.beneficiario_tercero_id
      INTO a.entrega_vista, a.receptor_visto, a.cuenta_vista, a.receptor_fijado_por_visto, a.beneficiario_visto_id
      FROM planilla.ordenes_de_embargo o JOIN planilla.descuentos_programados d ON d.id = o.descuento_id
     WHERE o.descuento_id = a.descuento_id;
  END IF;
  RETURN a;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.devolvible_de_autorizacion(la_autorizacion uuid, sin uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (
    (SELECT coalesce(sum(d.monto), 0) FROM planilla.lineas_de_devolucion d
       JOIN planilla.autorizaciones_de_embargos a ON a.id = d.autorizacion_id
       JOIN planilla.lineas_de_recibo l ON l.id = d.linea_de_recibo_id
       JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
       JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
      WHERE d.autorizacion_id = la_autorizacion AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
        AND NOT EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos c
          WHERE c.descuento_id = a.descuento_id AND c.estado = 'autorizada' AND c.tipo LIKE 'corregir%'
            AND c.resuelta_en > a.resuelta_en)
        AND d.monto <= l.monto - planilla.salido_de_la_linea(l.id, a.id)
        AND (a.tipo <> 'devolver' OR (NOT planilla.hubo_otro_embargo(l.id) AND NOT planilla.linea_tras_el_cese(l.id)
          AND NOT planilla.orden_por_error(a.descuento_id)))
        AND (a.tipo <> 'devolver_de_mas' OR NOT EXISTS (SELECT 1 FROM planilla.freno_de_la_orden(a.descuento_id) f
          WHERE f.detiene_todo OR f.detenido > 0)))
    - (SELECT coalesce(sum(r.monto), 0) FROM planilla.abonos_y_reintegros r
        WHERE r.autorizacion_id = la_autorizacion AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND r.estado <> 'anulado' AND r.id IS DISTINCT FROM sin))::numeric(14, 2);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_aprobacion_con_devolucion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM planilla.abonos_y_reintegros a
      JOIN planilla.descuentos_programados d ON d.id = a.descuento_id AND d.clase IN ('embargo_alimentos', 'embargo_comun')
      JOIN planilla.autorizaciones_de_embargos x ON x.id = a.autorizacion_id
     WHERE a.empresa_id = NEW.empresa_id AND a.tipo = 'reintegro' AND a.estado = 'vigente'
       AND a.novedad_id IN (SELECT l.novedad_id FROM planilla.lineas_de_recibo l
                              JOIN planilla.recibos rc ON rc.id = l.recibo_id
                             WHERE rc.planilla_id = NEW.id AND rc.vigente AND l.novedad_id IS NOT NULL)
       AND (planilla.devolvible_de_autorizacion(x.id, a.id) < a.monto
         -- Una resolución posterior de la orden que manda no pagar o entregar lo retenido.
         OR EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
              WHERE r.descuento_id = a.descuento_id AND r.anulada_en IS NULL AND r.creado_en > x.resuelta_en
                AND (r.tipo = 'no_pagar' OR r.destino_de_lo_retenido IN ('entregar_al_acreedor', 'entregar_al_juzgado')))
         OR (x.tipo = 'devolver_de_mas' AND EXISTS (
           SELECT 1 FROM planilla.descuentos_programados o
            WHERE o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id AND o.id <> d.id
              AND o.clase IN ('embargo_alimentos', 'embargo_comun') AND o.estado <> 'anulado'
              AND (o.creado_en > x.resuelta_en OR EXISTS (
                SELECT 1 FROM planilla.autorizaciones_de_embargos y
                 WHERE y.descuento_id = o.id AND y.estado = 'autorizada' AND y.resuelta_en > x.resuelta_en
                   AND y.tipo LIKE 'corregir%')))))) THEN
    RAISE EXCEPTION 'planilla_con_descuentos_por_revisar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_devolucion_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  a planilla.autorizaciones_de_embargos%ROWTYPE;
  usado numeric(14, 2);
  minima date;
BEGIN
  IF NEW.tipo = 'reintegro' AND NEW.forma = 'efectivo' AND NOT EXISTS (SELECT 1 FROM planilla.descuentos_programados d
       WHERE d.id = NEW.descuento_id AND d.clase IN ('embargo_alimentos', 'embargo_comun')) THEN
    RAISE EXCEPTION 'efectivo_solo_de_embargo' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.tipo <> 'reintegro' OR NOT EXISTS (SELECT 1 FROM planilla.descuentos_programados d
       WHERE d.id = NEW.descuento_id AND d.empresa_id = NEW.empresa_id
         AND d.clase IN ('embargo_alimentos', 'embargo_comun')) THEN
    RETURN NEW;
  END IF;
  -- El efectivo ya entregado no lo anula quien lo registró o lo pagó, como un pago de dinero liberado.
  IF TG_OP = 'UPDATE' AND OLD.forma = 'efectivo' AND OLD.estado = 'vigente' AND NEW.estado = 'anulado'
     AND (nullif(current_setting('app.usuario_id', true), '') IS NULL
       OR nullif(current_setting('app.usuario_id', true), '')::uuid IN (OLD.creado_por, OLD.pagado_por)) THEN
    RAISE EXCEPTION 'anula_devolucion_otra_persona' USING ERRCODE = 'AR010';
  END IF;
  PERFORM planilla.bloquear_retenciones(ARRAY[NEW.descuento_id], ARRAY[]::uuid[]);
  IF TG_OP = 'UPDATE' THEN
    IF NOT (OLD.estado = 'por_pagar' AND NEW.estado = 'vigente') THEN RETURN NEW; END IF;
    IF NEW.pagado_por IS NULL THEN RAISE EXCEPTION 'devuelve_otra_persona' USING ERRCODE = 'AR010'; END IF;
  END IF;
  a := planilla.exigir_devolucion_autorizada(NEW);
  SELECT coalesce(sum(r.monto), 0) INTO usado FROM planilla.abonos_y_reintegros r
   WHERE r.autorizacion_id = a.id AND r.estado <> 'anulado' AND r.id <> NEW.id;
  IF usado + NEW.monto > a.monto THEN
    RAISE EXCEPTION 'devolucion_excede_lo_autorizado' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'devolver_de_mas' AND NEW.monto <> a.monto THEN
    RAISE EXCEPTION 'devolucion_en_un_solo_pago' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.monto > planilla.devolvible_de_autorizacion(a.id, NEW.id) THEN
    RAISE EXCEPTION 'autorizacion_desactualizada' USING ERRCODE = 'AR010';
  END IF;
  minima := planilla.fecha_minima_de_devolucion(a.id);
  IF coalesce(NEW.fecha_de_pago, NEW.fecha) < minima OR (TG_OP = 'INSERT' AND NEW.fecha < minima) THEN
    RAISE EXCEPTION 'devolucion_con_fecha_anterior' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
