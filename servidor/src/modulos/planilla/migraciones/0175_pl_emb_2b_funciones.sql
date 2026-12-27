-- PL-EMB-2b, primera entrega (docs/modulos/diseno-planilla.md §43.18): corregir lo que pide y la clase de una orden
-- aplicada, devolver lo retenido de más por líneas de recibo con segunda persona, cheque y efectivo, y la reapertura de
-- la orden cubierta. Cada función reemplazada parte de su versión vigente.

CREATE OR REPLACE FUNCTION planilla.columnas_de_autorizacion(tipo text)
RETURNS text[] LANGUAGE sql IMMUTABLE
AS $$
  SELECT CASE tipo
    WHEN 'cambiar_entrega' THEN ARRAY['entrega_ordenada', 'receptor_ordenado', 'cuenta_de_entrega']
    WHEN 'corregir_recepcion' THEN ARRAY['fecha_de_notificacion']
    WHEN 'corregir_alimentos_atrasados' THEN ARRAY['alimentos_atrasados_desde', 'trae_atrasos', 'monto_de_atrasos']
    WHEN 'corregir_alcance' THEN ARRAY['inicio_segun_el_oficio', 'rige_desde', 'alcanza_lo_retenido']
    WHEN 'corregir_lo_que_pide' THEN ARRAY['forma', 'cuota', 'porcentaje', 'monto_total', 'fecha_de_inicio',
      'incluye_bonificacion', 'alcanza_aguinaldo_y_bono14', 'en_la_liquidacion', 'monto_en_la_liquidacion',
      'alcanza_indemnizacion']
    WHEN 'corregir_clase' THEN ARRAY['clase', 'concepto_id', 'alcanza_indemnizacion', 'alimentos_atrasados_desde',
      'trae_atrasos', 'monto_de_atrasos', 'inicio_segun_el_oficio', 'rige_desde', 'alcanza_lo_retenido']
    WHEN 'terminar' THEN ARRAY['estado', 'causa_del_cierre']
    WHEN 'anular' THEN ARRAY['estado', 'causa_del_cierre']
    WHEN 'terminar_por_error' THEN ARRAY['estado', 'causa_del_cierre']
    ELSE ARRAY[]::text[]
  END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.tipos_por_autorizar(descuento uuid, nuevo jsonb)
RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  n planilla.descuentos_programados%ROWTYPE;
  antes jsonb;
  despues jsonb;
  con_dinero boolean;
  de_embargo boolean;
  sueltan boolean;
  cambian text[];
  tipos text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados x
   WHERE x.id = descuento AND x.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND x.clase IN ('embargo_alimentos', 'embargo_comun');
  IF d.id IS NULL THEN RETURN tipos; END IF;
  antes := coalesce((SELECT to_jsonb(o) FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = d.id), '{}'::jsonb)
    || to_jsonb(d);
  despues := antes || nuevo;
  n := jsonb_populate_record(d, nuevo);
  SELECT coalesce(array_agg(c), ARRAY[]::text[]) INTO cambian FROM jsonb_object_keys(despues) c
   WHERE NOT planilla.mismo_valor(antes -> c, despues -> c);
  IF n.estado IS DISTINCT FROM d.estado AND n.estado = 'terminado' AND n.causa_del_cierre = 'error_de_registro' THEN
    tipos := tipos || 'terminar_por_error'::text;
  ELSIF n.estado IS DISTINCT FROM d.estado AND n.estado IN ('terminado', 'anulado') THEN
    IF planilla.embargo_compite(d.id, CASE n.estado WHEN 'anulado' THEN 'anular' ELSE 'terminar' END)
       OR planilla.retenido_en_la_empresa(d.id) > 0 THEN
      tipos := tipos || CASE n.estado WHEN 'anulado' THEN 'anular' ELSE 'terminar' END::text;
    END IF;
  END IF;
  -- El cambio de clase lleva consigo sus columnas: no pide además las otras correcciones.
  IF 'clase' = ANY (cambian) THEN
    tipos := tipos || 'corregir_clase'::text;
    cambian := ARRAY(SELECT c FROM unnest(cambian) c WHERE c <> ALL (planilla.columnas_de_autorizacion('corregir_clase')));
  END IF;
  de_embargo := planilla.hay_dinero_de_embargo_sin_entregar(d.trabajador_id);
  sueltan := planilla.hay_dinero_que_los_alimentos_pueden_soltar(d.trabajador_id, d.id);
  IF cambian && ARRAY['fecha_de_notificacion', 'alimentos_atrasados_desde'] THEN
    con_dinero := de_embargo OR planilla.descuento_aplicado(d.id)
      OR (planilla.es_alimentos_privilegiados(d) IS DISTINCT FROM planilla.es_alimentos_privilegiados(n)
        AND planilla.embargo_compite(d.id, 'terminar'));
    IF 'fecha_de_notificacion' = ANY (cambian)
       AND (con_dinero OR planilla.embargo_compite(d.id, 'corregir_recepcion')) THEN
      tipos := tipos || 'corregir_recepcion'::text;
    END IF;
    IF 'alimentos_atrasados_desde' = ANY (cambian)
       AND (con_dinero OR planilla.embargo_compite(d.id, 'corregir_alimentos_atrasados')) THEN
      tipos := tipos || 'corregir_alimentos_atrasados'::text;
    END IF;
  END IF;
  IF sueltan AND cambian && ARRAY['trae_atrasos', 'monto_de_atrasos']
     AND NOT 'corregir_alimentos_atrasados' = ANY (tipos) THEN
    tipos := tipos || 'corregir_alimentos_atrasados'::text;
  END IF;
  IF sueltan AND cambian && planilla.columnas_de_autorizacion('corregir_alcance') THEN
    tipos := tipos || 'corregir_alcance'::text;
  END IF;
  IF cambian && planilla.columnas_de_autorizacion('cambiar_entrega') AND planilla.descuento_aplicado(d.id) THEN
    tipos := tipos || 'cambiar_entrega'::text;
  END IF;
  IF cambian && planilla.columnas_de_autorizacion('corregir_lo_que_pide')
     AND (planilla.descuento_aplicado(d.id) OR planilla.embargo_compite(d.id, 'corregir_lo_que_pide')
       OR (de_embargo AND 'fecha_de_inicio' = ANY (cambian))) THEN
    tipos := tipos || 'corregir_lo_que_pide'::text;
  END IF;
  RETURN tipos;
END;
$$;
--> statement-breakpoint
-- La clase solo cambia entre las dos de embargo y con su autorización exacta, dada en esta transacción.
CREATE OR REPLACE FUNCTION planilla.proteger_autoria_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NEW.trabajador_id IS DISTINCT FROM OLD.trabajador_id
     OR NEW.creado_por IS DISTINCT FROM OLD.creado_por OR NEW.creado_en IS DISTINCT FROM OLD.creado_en
     OR (NEW.clase IS DISTINCT FROM OLD.clase
       -- De alimentos a común; el cambio contrario espera la confirmación de la forma (PL-EMB-2b).
       AND (NEW.clase <> 'embargo_comun' OR OLD.clase <> 'embargo_alimentos'
         OR planilla.autorizacion_exacta(OLD.id, 'corregir_clase', to_jsonb(OLD), to_jsonb(NEW)) IS NULL)) THEN
    RAISE EXCEPTION 'autoria_de_embargo_fija' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_descuento_aplicado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  libres text[] := ARRAY['estado', 'motivo', 'cubierto_en_planilla_id', 'localidad_id', 'grupo_de_pago_id',
                         'causa_del_cierre', 'abono_que_cerro_id', 'resolucion_de_cierre_id', 'fecha_de_anulacion', 'anulado_por', 'actualizado_en', 'actualizado_por'];
  fechas text[] := ARRAY['fecha_de_notificacion', 'alimentos_atrasados_desde'];
BEGIN
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) AND NOT (NEW.estado = 'anulado' AND OLD.estado <> 'anulado') THEN
    RETURN NEW;
  END IF;
  IF NOT planilla.descuento_aplicado(OLD.id) THEN RETURN NEW; END IF;
  -- El monto que una condonación al corregir le había quitado y que se anula en esta misma transacción.
  IF NEW.estado <> 'anulado'
     AND (to_jsonb(NEW) - libres - 'monto_total') = (to_jsonb(OLD) - libres - 'monto_total')
     AND NEW.monto_total = OLD.monto_total + (
       SELECT sum(c.monto) FROM planilla.condonaciones c
        WHERE c.descuento_id = OLD.id AND c.origen = 'corregir' AND c.estado = 'anulada' AND c.anulada_en = now()) THEN
    RETURN NEW;
  END IF;
  -- En un embargo, cada columna que cambia la cubre una autorización exacta de otra persona.
  IF OLD.clase IN ('embargo_alimentos', 'embargo_comun') AND NEW.estado = OLD.estado AND NOT EXISTS (
       SELECT 1 FROM jsonb_each(to_jsonb(NEW) - libres) c
        WHERE (to_jsonb(OLD) -> c.key) IS DISTINCT FROM c.value
          AND NOT EXISTS (
            SELECT 1 FROM unnest(ARRAY['corregir_recepcion', 'corregir_alimentos_atrasados', 'corregir_lo_que_pide',
                'corregir_clase']) t(tipo)
             WHERE c.key = ANY (planilla.columnas_de_autorizacion(t.tipo))
               AND planilla.autorizacion_exacta(OLD.id, t.tipo, to_jsonb(OLD), to_jsonb(NEW)) IS NOT NULL)) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'descuento_con_aplicaciones' USING ERRCODE = 'AR010';
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.embargos_para_medir(personas uuid[], desde_el date)
RETURNS TABLE (
  descuento_id uuid, trabajador_id uuid, lugar_sin_confirmar boolean, lo_que_pediria jsonb, recepcion_propuesta jsonb,
  atrasos_propuestos jsonb, registrada_el date, sin_efecto_desde date
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT d.id, d.trabajador_id,
         s.recepcion IS NOT NULL OR s.atrasos IS NOT NULL OR s.alta_sin_confirmar,
         s.pide, s.recepcion, s.atrasos,
         CASE WHEN s.alta_sin_confirmar THEN (d.creado_en AT TIME ZONE 'America/Guatemala')::date END,
         least(s.cese, (SELECT coalesce(r.deja_de_retener_desde, r.recibida_el) FROM planilla.resoluciones_de_embargos r
                         WHERE r.id = d.resolucion_de_cierre_id))
    FROM planilla.descuentos_programados d
    CROSS JOIN LATERAL (
      SELECT
        coalesce(bool_or(a.tipo = 'alta_anterior') AND NOT bool_or(a.tipo = 'alta_anterior' AND a.estado = 'autorizada'), false)
          AS alta_sin_confirmar,
        nullif(coalesce((jsonb_agg(a.cambio -> 'nuevo')
            FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_lo_que_pide')) -> 0, '{}'::jsonb)
          || coalesce((jsonb_agg(a.cambio -> 'nuevo')
            FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_clase')) -> 0, '{}'::jsonb), '{}'::jsonb) AS pide,
        (jsonb_agg(a.cambio -> 'nuevo') FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_recepcion')) -> 0
          AS recepcion,
        (jsonb_agg(a.cambio -> 'nuevo')
          FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_alimentos_atrasados')) -> 0 AS atrasos,
        min(CASE
              WHEN a.tipo = 'terminar' AND a.estado IN ('solicitada', 'autorizada')
                THEN coalesce(r.deja_de_retener_desde, r.recibida_el, date '0001-01-01')
              WHEN a.estado <> 'solicitada' THEN NULL
              WHEN a.tipo IN ('anular', 'terminar_por_error') THEN date '0001-01-01'
            END) AS cese
        FROM planilla.autorizaciones_de_embargos a
        LEFT JOIN planilla.resoluciones_de_embargos r ON r.id = a.resolucion_id
       WHERE a.descuento_id = d.id
    ) s
   WHERE d.trabajador_id = ANY (personas) AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.clase IN ('embargo_alimentos', 'embargo_comun') AND planilla.orden_que_cuenta(d.id, desde_el);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.duda_aclarada(la_linea uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.lineas_de_recibo l
      JOIN planilla.descuentos_programados d ON d.id = l.descuento_programado_id
      JOIN planilla.descuentos_programados o ON o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id
       AND o.clase IN ('embargo_alimentos', 'embargo_comun')
      JOIN planilla.autorizaciones_de_embargos a ON a.descuento_id = o.id
     WHERE l.id = la_linea AND a.resuelta_en > l.creado_en
       AND ((a.estado = 'autorizada' AND a.tipo IN ('alta_anterior', 'corregir_recepcion', 'corregir_alimentos_atrasados',
              'corregir_lo_que_pide', 'corregir_clase', 'anular', 'terminar_por_error'))
         OR (a.estado = 'rechazada' AND a.creado_en <= l.creado_en AND a.tipo IN ('corregir_recepcion',
              'corregir_alimentos_atrasados', 'corregir_lo_que_pide', 'corregir_clase', 'terminar', 'anular', 'terminar_por_error'))));
$$;
--> statement-breakpoint
-- Lo comprometido a devolver de una línea: lo de las autorizaciones pedidas o dadas, sin contar la de `sin`.
CREATE FUNCTION planilla.devuelto_de_la_linea(la_linea uuid, sin uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT coalesce(sum(d.monto), 0)::numeric(14, 2) FROM planilla.lineas_de_devolucion d
    JOIN planilla.autorizaciones_de_embargos a ON a.id = d.autorizacion_id AND a.estado IN ('solicitada', 'autorizada')
   WHERE d.linea_de_recibo_id = la_linea AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND d.autorizacion_id IS DISTINCT FROM sin;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.devuelto_de_la_linea(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.devuelto_de_la_linea(uuid, uuid) TO arrancar_app;
--> statement-breakpoint
-- Todo lo que ya salió o está comprometido de una línea: pagado, pasado a otra orden y por devolver.
CREATE FUNCTION planilla.salido_de_la_linea(la_linea uuid, sin uuid)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (planilla.pagado_de_la_linea(la_linea) + planilla.devuelto_de_la_linea(la_linea, sin))::numeric(14, 2);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.salido_de_la_linea(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.verificar_liberacion(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  l planilla.lineas_de_recibo%ROWTYPE;
  entrega text;
  incompleta boolean;
  tomado numeric(14, 2);
BEGIN
  SELECT x.* INTO l FROM planilla.lineas_de_recibo x
    JOIN planilla.recibos rc ON rc.id = x.recibo_id AND rc.vigente
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
   WHERE x.id = a.linea_de_recibo_id;
  IF l.id IS NULL THEN RAISE EXCEPTION 'linea_sin_aprobar' USING ERRCODE = 'AR010'; END IF;
  SELECT o.entrega_ordenada, o.por_completar INTO entrega, incompleta
    FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = a.descuento_id;
  IF incompleta THEN RAISE EXCEPTION 'orden_incompleta' USING ERRCODE = 'AR010'; END IF;
  IF entrega IS NULL OR entrega = 'no_lo_dice' THEN RAISE EXCEPTION 'entrega_no_lo_dice' USING ERRCODE = 'AR010'; END IF;
  IF NOT planilla.resolucion_permite_liberar(a.resolucion_id, l.id) THEN
    IF planilla.linea_tras_el_cese(l.id) THEN RAISE EXCEPTION 'liberacion_tras_el_cese' USING ERRCODE = 'AR010'; END IF;
    RAISE EXCEPTION 'resolucion_no_favorece' USING ERRCODE = 'AR010';
  END IF;
  SELECT coalesce((SELECT sum(x.monto) FROM planilla.autorizaciones_de_embargos x
           WHERE x.linea_de_recibo_id = l.id AND x.tipo = 'liberar' AND x.id IS DISTINCT FROM a.id
             AND (x.estado = 'solicitada' OR (x.estado = 'autorizada' AND planilla.liberacion_sirve(x.id)))), 0)
       + coalesce((SELECT sum(n.monto) FROM planilla.renglones_de_pago_de_retencion n
           JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
          WHERE n.linea_de_recibo_id = l.id AND n.autorizacion_id IS NOT NULL AND n.autorizacion_id IS DISTINCT FROM a.id
            AND NOT planilla.liberacion_sirve(n.autorizacion_id)
            AND NOT EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos y
                             WHERE y.id = n.autorizacion_id AND y.tipo = 'reasignar')), 0)
       + planilla.reasignado_de_la_linea(l.id) + planilla.devuelto_de_la_linea(l.id, NULL) INTO tomado;
  IF a.monto > a.en_disputa_medido OR a.en_disputa_medido > l.monto OR tomado + a.monto > l.monto THEN
    RAISE EXCEPTION 'liberacion_excede_la_linea' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.revisar_cuanto_se_paga(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  r record;
  libre numeric(14, 2);
  liberado numeric(14, 2);
BEGIN
  FOR r IN
    SELECT l.monto AS linea, l.id AS linea_id,
           least(l.monto, greatest(coalesce(planilla.piso_de_disputa(l.id), 0), max(n.en_disputa_al_pagar))) AS disputa,
           bool_or(n.autorizacion_id IS NULL) AS entra_libre, bool_or(n.autorizacion_id IS NOT NULL) AS entra_liberado
      FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.lineas_de_recibo l ON l.id = n.linea_de_recibo_id
     WHERE n.pago_id = el_pago.id
     GROUP BY l.id, l.monto
  LOOP
    SELECT coalesce(sum(n.monto) FILTER (WHERE n.autorizacion_id IS NULL), 0),
           coalesce(sum(n.monto) FILTER (WHERE n.autorizacion_id IS NOT NULL), 0)
      INTO libre, liberado
      FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
     WHERE n.linea_de_recibo_id = r.linea_id AND NOT EXISTS (
       SELECT 1 FROM planilla.autorizaciones_de_embargos y WHERE y.id = n.autorizacion_id AND y.tipo = 'reasignar');
    IF r.entra_libre AND libre > r.linea - r.disputa THEN RAISE EXCEPTION 'pago_excede_lo_libre' USING ERRCODE = 'AR010'; END IF;
    IF r.entra_liberado AND liberado > r.disputa THEN RAISE EXCEPTION 'ya_no_esta_en_disputa' USING ERRCODE = 'AR010'; END IF;
    IF libre + liberado + planilla.reasignado_de_la_linea(r.linea_id)
       + planilla.devuelto_de_la_linea(r.linea_id, NULL) > r.linea THEN RAISE EXCEPTION 'pago_excede_la_linea' USING ERRCODE = 'AR010'; END IF;
  END LOOP;
  IF EXISTS (
    SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id
     WHERE n.pago_id = el_pago.id AND a.monto < (
       SELECT sum(x.monto) FROM planilla.renglones_de_pago_de_retencion x
         JOIN planilla.pagos_de_retenciones g ON g.id = x.pago_id AND g.estado = 'vigente'
        WHERE x.autorizacion_id = a.id)) THEN
    RAISE EXCEPTION 'pago_excede_lo_liberado' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
-- Las líneas de una devolución: de la orden, de planillas aprobadas, sin pasar de lo que queda, acreditadas al mismo
-- beneficiario y con las condiciones de su causa. Suman el monto autorizado.
CREATE FUNCTION planilla.verificar_devolucion(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  suma numeric(14, 2);
  beneficiarios integer;
BEGIN
  PERFORM planilla.bloquear_retenciones(ARRAY[a.descuento_id], ARRAY[]::uuid[]);
  SELECT coalesce(sum(d.monto), 0), count(DISTINCT coalesce(l.beneficiario_acreditado_id, a.descuento_id))
    INTO suma, beneficiarios
    FROM planilla.lineas_de_devolucion d JOIN planilla.lineas_de_recibo l ON l.id = d.linea_de_recibo_id
   WHERE d.autorizacion_id = a.id;
  IF suma <> a.monto THEN RAISE EXCEPTION 'devolucion_sin_sus_lineas' USING ERRCODE = 'AR010'; END IF;
  IF beneficiarios > 1 THEN RAISE EXCEPTION 'devolucion_de_varios_beneficiarios' USING ERRCODE = 'AR010'; END IF;
  IF EXISTS (
    SELECT 1 FROM planilla.lineas_de_devolucion d
      LEFT JOIN planilla.lineas_de_recibo l ON l.id = d.linea_de_recibo_id AND l.descuento_programado_id = a.descuento_id
      LEFT JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
      LEFT JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
     WHERE d.autorizacion_id = a.id
       AND (p.id IS NULL OR d.descuento_id <> a.descuento_id OR d.retenido <> l.monto
         OR d.monto > l.monto - planilla.salido_de_la_linea(l.id, a.id))) THEN
    RAISE EXCEPTION 'devolucion_excede_lo_devolvible' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'devolver_de_mas' AND EXISTS (SELECT 1 FROM planilla.freno_de_la_orden(a.descuento_id) f
       WHERE f.detiene_todo OR f.detenido > 0) THEN
    RAISE EXCEPTION 'devolucion_con_no_pagar' USING ERRCODE = 'AR010';
  END IF;
  PERFORM planilla.verificar_causa_de_la_devolucion(a);
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_devolucion(planilla.autorizaciones_de_embargos) FROM PUBLIC;
--> statement-breakpoint
-- Error de registro: la orden ya cerrada por esa causa. Tras el cese: períodos posteriores y un levantamiento de la
-- orden sin otra resolución posterior que dé otro destino. Las demás causas, sobre períodos en que la orden regía.
CREATE FUNCTION planilla.verificar_causa_de_la_devolucion(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  tras_el_cese boolean;
  durante boolean;
BEGIN
  SELECT coalesce(bool_or(planilla.linea_tras_el_cese(d.linea_de_recibo_id)), false),
         coalesce(bool_or(NOT planilla.linea_tras_el_cese(d.linea_de_recibo_id)), false)
    INTO tras_el_cese, durante FROM planilla.lineas_de_devolucion d WHERE d.autorizacion_id = a.id;
  IF a.causa = 'error_de_registro' THEN
    IF NOT EXISTS (SELECT 1 FROM planilla.descuentos_programados x
         WHERE x.id = a.descuento_id AND x.causa_del_cierre = 'error_de_registro') THEN
      RAISE EXCEPTION 'devolucion_sin_su_causa' USING ERRCODE = 'AR010';
    END IF;
    RETURN;
  END IF;
  IF planilla.orden_por_error(a.descuento_id) THEN RAISE EXCEPTION 'orden_por_error' USING ERRCODE = 'AR010'; END IF;
  IF a.causa = 'tras_el_cese' THEN
    IF durante OR NOT EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
         WHERE r.id = a.resolucion_id AND r.descuento_id = a.descuento_id AND r.tipo = 'levantamiento'
           AND r.anulada_en IS NULL) OR EXISTS (
         SELECT 1 FROM planilla.resoluciones_de_embargos r
           JOIN planilla.resoluciones_de_embargos s ON s.id = a.resolucion_id
          WHERE r.descuento_id = a.descuento_id AND r.anulada_en IS NULL AND r.recibida_el > s.recibida_el
            AND r.destino_de_lo_retenido IN ('entregar_al_acreedor', 'entregar_al_juzgado')) THEN
      RAISE EXCEPTION 'devolucion_sin_su_causa' USING ERRCODE = 'AR010';
    END IF;
  ELSIF tras_el_cese THEN
    RAISE EXCEPTION 'devolucion_sin_su_causa' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'devolver' AND EXISTS (SELECT 1 FROM planilla.lineas_de_devolucion d
       WHERE d.autorizacion_id = a.id AND planilla.hubo_otro_embargo(d.linea_de_recibo_id)) THEN
    RAISE EXCEPTION 'devolucion_excede_lo_devolvible' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_causa_de_la_devolucion(planilla.autorizaciones_de_embargos) FROM PUBLIC;
--> statement-breakpoint
-- Las líneas entran después de su solicitud: se revisan al cerrar la transacción.
CREATE FUNCTION planilla.verificar_devolucion_pedida()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  a planilla.autorizaciones_de_embargos%ROWTYPE;
BEGIN
  SELECT * INTO a FROM planilla.autorizaciones_de_embargos x WHERE x.id = NEW.id;
  IF a.estado = 'solicitada' THEN PERFORM planilla.verificar_devolucion(a); END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_devolucion_pedida() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_devolucion_pedida AFTER INSERT ON planilla.autorizaciones_de_embargos
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.tipo IN ('devolver', 'devolver_de_mas'))
  EXECUTE FUNCTION planilla.verificar_devolucion_pedida();
--> statement-breakpoint
-- Una línea solo se anota con su autorización todavía por resolver.
CREATE FUNCTION planilla.proteger_linea_de_devolucion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos a
       WHERE a.id = NEW.autorizacion_id AND a.empresa_id = NEW.empresa_id AND a.descuento_id = NEW.descuento_id
         AND a.tipo IN ('devolver', 'devolver_de_mas') AND a.estado = 'solicitada' AND a.creado_en = now()) THEN
    RAISE EXCEPTION 'devolucion_sin_autorizar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_linea_de_devolucion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_linea_de_devolucion BEFORE INSERT ON planilla.lineas_de_devolucion
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_linea_de_devolucion();
--> statement-breakpoint
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.lineas_de_devolucion
  FOR EACH ROW EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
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
  RETURN a;
END;
$$;
--> statement-breakpoint
-- Lo que de una autorización de devolver todavía se puede entregar, sin contar el reintegro `sin`: sus líneas que
-- siguen valiendo menos lo ya reintegrado con ella. Reemplaza a lo que se calculaba sobre toda la orden.
CREATE FUNCTION planilla.devolvible_de_autorizacion(la_autorizacion uuid, sin uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (
    (SELECT coalesce(sum(d.monto), 0) FROM planilla.lineas_de_devolucion d
       JOIN planilla.autorizaciones_de_embargos a ON a.id = d.autorizacion_id
       JOIN planilla.lineas_de_recibo l ON l.id = d.linea_de_recibo_id
       JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
       JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
      WHERE d.autorizacion_id = la_autorizacion AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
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
REVOKE EXECUTE ON FUNCTION planilla.devolvible_de_autorizacion(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.devolvible_de_autorizacion(uuid, uuid) TO arrancar_app;
--> statement-breakpoint
-- Ni antes del día en que se autorizó ni del devengo más reciente de lo que se devuelve: no se carga un pasivo antes de
-- que nazca.
CREATE FUNCTION planilla.fecha_minima_de_devolucion(la_autorizacion uuid)
RETURNS date LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT greatest(
    (a.resuelta_en AT TIME ZONE 'America/Guatemala')::date,
    (SELECT max(p.fecha_de_devengo) FROM planilla.lineas_de_devolucion d
       JOIN planilla.lineas_de_recibo l ON l.id = d.linea_de_recibo_id
       JOIN planilla.recibos rc ON rc.id = l.recibo_id
       JOIN planilla.planillas p ON p.id = rc.planilla_id
      WHERE d.autorizacion_id = a.id))
    FROM planilla.autorizaciones_de_embargos a
   WHERE a.id = la_autorizacion AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.fecha_minima_de_devolucion(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.fecha_minima_de_devolucion(uuid) TO arrancar_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.exigir_devolucion_autorizada(r planilla.abonos_y_reintegros)
RETURNS planilla.autorizaciones_de_embargos LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  a planilla.autorizaciones_de_embargos%ROWTYPE;
BEGIN
  SELECT * INTO a FROM planilla.autorizaciones_de_embargos x
   WHERE x.id = r.autorizacion_id AND x.descuento_id = r.descuento_id AND x.empresa_id = r.empresa_id
     AND x.tipo IN ('devolver', 'devolver_de_mas') AND x.estado = 'autorizada' FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'devolucion_sin_autorizar' USING ERRCODE = 'AR010'; END IF;
  IF usuario IS NULL OR a.resuelta_por IS NULL OR a.resuelta_por = usuario
     OR r.creado_por IS NULL OR r.creado_por = a.resuelta_por OR r.pagado_por = a.resuelta_por THEN
    RAISE EXCEPTION 'devuelve_otra_persona' USING ERRCODE = 'AR010';
  END IF;
  RETURN a;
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
--> statement-breakpoint
-- La devolución que va con la planilla sale al aprobarla: no se aprueba si dejó de valer o si, después de autorizarla,
-- se registró o corrigió otra orden de embargo de la persona (se mide otra vez). El rechazo no nombra el embargo.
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
CREATE OR REPLACE FUNCTION planilla.proteger_planilla_con_retenciones()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  lineas uuid[] := ARRAY(SELECT l.id FROM planilla.recibos rc JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
                          WHERE rc.planilla_id = NEW.id AND l.descuento_programado_id IS NOT NULL);
BEGIN
  PERFORM planilla.bloquear_retenciones(ARRAY[]::uuid[], lineas);
  IF EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
       JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id
      WHERE n.linea_de_recibo_id = ANY (lineas)
        AND (g.estado = 'vigente' OR NEW.fecha_de_anulacion < g.fecha_de_anulacion))
     OR EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos a
      WHERE a.linea_de_recibo_id = ANY (lineas) AND a.tipo IN ('liberar', 'reasignar') AND a.estado IN ('solicitada', 'autorizada'))
     OR EXISTS (SELECT 1 FROM planilla.lineas_de_devolucion v
       JOIN planilla.abonos_y_reintegros r ON r.autorizacion_id = v.autorizacion_id AND r.estado <> 'anulado'
      WHERE v.linea_de_recibo_id = ANY (lineas)) THEN
    RAISE EXCEPTION 'planilla_con_descuentos_por_revisar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- Lo tomado de más sobre el total ordenado (toda la cadena), menos lo ya comprometido a devolver.
CREATE FUNCTION planilla.retenido_sobre_el_total(la_orden uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT coalesce(
      planilla.retenido_antes_en_la_cadena(d.id, NULL)
      + (SELECT coalesce(sum(l.monto), 0) FROM planilla.aportes_de_los_descuentos() l
           JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
           JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
          WHERE l.descuento_id = d.id)
      + (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
          WHERE a.descuento_id = d.id AND a.tipo = 'abono' AND a.estado = 'vigente')
      - (SELECT coalesce(sum(v.monto), 0) FROM planilla.lineas_de_devolucion v
           JOIN planilla.autorizaciones_de_embargos x ON x.id = v.autorizacion_id AND x.estado IN ('solicitada', 'autorizada')
          WHERE v.descuento_id = d.id)
      - d.monto_total, 0)::numeric(14, 2)
    FROM planilla.descuentos_programados d
   WHERE d.id = la_orden AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND d.monto_total IS NOT NULL;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.retenido_sobre_el_total(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.retenido_sobre_el_total(uuid) TO arrancar_app;
--> statement-breakpoint
-- Lo devuelto deja de contar como abonado: reabre la orden que una planilla cerró por cubierta y, si el reintegro se
-- anula, la vuelve a cerrar. No toca las cerradas por finiquito, por error o por levantamiento. Devuelve cómo estaba.
CREATE FUNCTION planilla.ajustar_cierre_por_devolucion(la_orden uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  saldo numeric(14, 2);
  ultima uuid;
  antes jsonb;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados x
   WHERE x.id = la_orden AND x.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND x.clase IN ('embargo_alimentos', 'embargo_comun') AND x.monto_total IS NOT NULL FOR UPDATE;
  IF d.id IS NULL THEN RETURN NULL; END IF;
  antes := planilla.foto_de_descuento(d);
  saldo := d.monto_total - planilla.retenido_antes_en_la_cadena(d.id, NULL)
    - (SELECT coalesce(sum(l.monto), 0) FROM planilla.aportes_de_los_descuentos() l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
         JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
        WHERE l.descuento_id = d.id)
    - (SELECT coalesce(sum(CASE a.tipo WHEN 'abono' THEN a.monto ELSE -a.monto END), 0)
         FROM planilla.abonos_y_reintegros a WHERE a.descuento_id = d.id AND a.estado IN ('vigente', 'por_pagar'));
  IF d.estado = 'terminado' AND d.causa_del_cierre = 'planilla' AND saldo > 0 AND NOT planilla.cerrado_por_finiquito(d.id) THEN
    UPDATE planilla.descuentos_programados
       SET estado = 'vigente', cubierto_en_planilla_id = NULL, causa_del_cierre = NULL, actualizado_en = now()
     WHERE id = d.id;
    RETURN antes;
  END IF;
  IF d.estado <> 'vigente' OR saldo > 0 OR NOT EXISTS (SELECT 1 FROM planilla.lineas_de_devolucion v WHERE v.descuento_id = d.id) THEN
    RETURN NULL;
  END IF;
  SELECT p.id INTO ultima FROM planilla.lineas_de_recibo l
    JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
   WHERE l.descuento_programado_id = d.id ORDER BY p.fecha_de_devengo DESC, p.id DESC LIMIT 1;
  IF ultima IS NULL THEN RETURN NULL; END IF;
  UPDATE planilla.descuentos_programados
     SET estado = 'terminado', cubierto_en_planilla_id = ultima, causa_del_cierre = 'planilla', actualizado_en = now()
   WHERE id = d.id;
  RETURN antes;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ajustar_cierre_por_devolucion(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ajustar_cierre_por_devolucion(uuid) TO arrancar_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.revisar_frenos_del_pago(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  r record;
  f record;
  entrega text;
BEGIN
  FOR r IN SELECT DISTINCT n.descuento_id FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = el_pago.id LOOP
    IF planilla.retenido_sin_entregar(r.descuento_id) < 0 THEN
      RAISE EXCEPTION 'pago_excede_lo_retenido' USING ERRCODE = 'AR010';
    END IF;
  END LOOP;
  IF NOT el_pago.de_embargo THEN RETURN; END IF;
  SELECT * INTO f FROM planilla.freno_de_la_orden(el_pago.descuento_id);
  SELECT o.entrega_ordenada INTO entrega FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = el_pago.descuento_id;
  IF coalesce(f.destino IN ('devolver_al_trabajador', 'no_lo_dice'), false)
     OR (f.destino IS NOT DISTINCT FROM 'entregar_al_juzgado' AND entrega IS DISTINCT FROM 'al_juzgado') THEN
    RAISE EXCEPTION 'destino_no_deja_pagar' USING ERRCODE = 'AR010';
  END IF;
  IF (f.detiene_todo AND EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
        WHERE n.pago_id = el_pago.id AND n.autorizacion_id IS NULL))
     OR (f.detenido > 0 AND planilla.retenido_sin_entregar(el_pago.descuento_id) < f.detenido) THEN
    RAISE EXCEPTION 'orden_de_no_pagar' USING ERRCODE = 'AR010';
  END IF;
  -- H5 al revés: de una línea no sale entre lo pagado y lo que se devuelve más de lo retenido.
  IF EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
        JOIN planilla.lineas_de_recibo l ON l.id = n.linea_de_recibo_id
       WHERE n.pago_id = el_pago.id AND planilla.salido_de_la_linea(l.id, NULL) > l.monto) THEN
    RAISE EXCEPTION 'pago_de_lo_devuelto' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_entrega_ordenada()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  cambia boolean;
  pidio uuid;
  autorizo uuid;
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
    NEW.receptor_ordenado := planilla.nombre_para_entregar(d.id);
  END IF;
  IF TG_OP = 'INSERT' THEN RETURN NEW; END IF;
  cambia := (NEW.entrega_ordenada, NEW.receptor_ordenado, NEW.cuenta_de_entrega)
    IS DISTINCT FROM (OLD.entrega_ordenada, OLD.receptor_ordenado, OLD.cuenta_de_entrega);
  SELECT a.creado_por, a.resuelta_por INTO pidio, autorizo FROM planilla.autorizaciones_de_embargos a
   WHERE a.id = planilla.id_de_la_autorizacion_exacta(d.id, 'cambiar_entrega', to_jsonb(OLD), to_jsonb(NEW));
  IF cambia AND pidio IS NULL AND planilla.descuento_aplicado(d.id) THEN
    RAISE EXCEPTION 'entrega_sin_autorizar' USING ERRCODE = 'AR010';
  END IF;
  IF planilla.hay_dinero_que_los_alimentos_pueden_soltar(d.trabajador_id, d.id) THEN
    FOREACH tipo_revisado IN ARRAY ARRAY['corregir_alcance', 'corregir_alimentos_atrasados'] LOOP
      IF EXISTS (SELECT 1 FROM unnest(planilla.columnas_de_autorizacion(tipo_revisado)) c
                  WHERE to_jsonb(OLD) -> c IS DISTINCT FROM to_jsonb(NEW) -> c)
         AND planilla.autorizacion_exacta(d.id, tipo_revisado, to_jsonb(OLD), to_jsonb(NEW)) IS NULL
         -- Al corregir la clase, sus columnas salen con la autorización del cambio de clase.
         AND planilla.autorizacion_exacta(d.id, 'corregir_clase', to_jsonb(OLD), to_jsonb(NEW)) IS NULL THEN
        RAISE EXCEPTION 'datos_de_alimentos_sin_autorizar' USING ERRCODE = 'AR010';
      END IF;
    END LOOP;
  END IF;
  IF pg_trigger_depth() > 1 AND (NEW.receptor_fijado_por, NEW.receptor_autorizado_por)
       IS DISTINCT FROM (OLD.receptor_fijado_por, OLD.receptor_autorizado_por) THEN
    RETURN NEW;
  END IF;
  NEW.receptor_fijado_por := CASE WHEN cambia THEN coalesce(pidio, nullif(current_setting('app.usuario_id', true), '')::uuid) ELSE OLD.receptor_fijado_por END;
  NEW.receptor_autorizado_por := CASE WHEN cambia THEN autorizo ELSE OLD.receptor_autorizado_por END;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP FUNCTION planilla.devolvible_de_embargo(uuid, uuid);
--> statement-breakpoint
DROP FUNCTION planilla.fecha_minima_de_devolucion(uuid, numeric);
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.cese_de_la_orden(uuid) TO arrancar_app;
