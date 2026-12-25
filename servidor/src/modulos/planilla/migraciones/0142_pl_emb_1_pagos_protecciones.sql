-- PL-EMB-1, paso 5a (docs/modulos/diseno-planilla.md §43.16, A a C): la base completa del pago de las retenciones, de la
-- liberación y del cierre de un embargo. Quién puede pagar y cuánto lo dicen las mismas funciones que usan la lista, el
-- caso de uso y los disparadores. Corre como el dueño de la base. Cada función reemplazada parte de su versión vigente.

-- Lo que Drizzle no escribe: la llave de la resolución de cierre (su tabla ya depende de la del descuento) y la causa nueva.
ALTER TABLE planilla.descuentos_programados ADD CONSTRAINT descuentos_resolucion_de_cierre_fk
  FOREIGN KEY (resolucion_de_cierre_id, empresa_id) REFERENCES planilla.resoluciones_de_embargos (id, empresa_id);
--> statement-breakpoint
ALTER TABLE planilla.descuentos_programados DROP CONSTRAINT descuentos_causa_valida;
--> statement-breakpoint
ALTER TABLE planilla.descuentos_programados ADD CONSTRAINT descuentos_causa_valida
  CHECK (causa_del_cierre IS NULL OR causa_del_cierre IN ('abono', 'planilla', 'condonacion', 'anulacion', 'manual', 'error_de_registro'));
--> statement-breakpoint
ALTER TABLE planilla.descuentos_programados ADD CONSTRAINT descuentos_causa_de_error_solo_de_embargo
  CHECK (NOT coalesce(causa_del_cierre = 'error_de_registro', false) OR clase IN ('embargo_alimentos', 'embargo_comun'));
--> statement-breakpoint
-- ¿La orden se cerró, o se pidió cerrar, por error de registro? Con la solicitud autorizada y sin cerrar, sigue frenada.
CREATE FUNCTION planilla.orden_por_error(la_orden uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM planilla.descuentos_programados d
                  WHERE d.id = la_orden AND d.causa_del_cierre = 'error_de_registro')
    OR EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos a
                WHERE a.descuento_id = la_orden AND a.tipo = 'terminar_por_error' AND a.estado IN ('solicitada', 'autorizada'));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.orden_por_error(uuid) FROM PUBLIC;
--> statement-breakpoint
-- Desde qué día dejó de regir la orden (R2): el de la resolución de una terminación pedida o autorizada, el de la que
-- sustenta su cierre, o el de un levantamiento registrado en su ficha, aunque nadie la haya terminado. El primero.
CREATE FUNCTION planilla.cese_de_la_orden(la_orden uuid)
RETURNS date LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT least(
    (SELECT min(coalesce(r.deja_de_retener_desde, r.recibida_el)) FROM planilla.autorizaciones_de_embargos a
       JOIN planilla.resoluciones_de_embargos r ON r.id = a.resolucion_id
      WHERE a.descuento_id = la_orden AND a.tipo = 'terminar' AND a.estado IN ('solicitada', 'autorizada')),
    (SELECT coalesce(r.deja_de_retener_desde, r.recibida_el) FROM planilla.descuentos_programados d
       JOIN planilla.resoluciones_de_embargos r ON r.id = d.resolucion_de_cierre_id
      WHERE d.id = la_orden),
    (SELECT min(coalesce(r.deja_de_retener_desde, r.recibida_el)) FROM planilla.resoluciones_de_embargos r
      WHERE r.descuento_id = la_orden AND r.tipo = 'levantamiento' AND r.anulada_en IS NULL));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.cese_de_la_orden(uuid) FROM PUBLIC;
--> statement-breakpoint
-- ¿Lo que retuvo esta línea es de un período en que la orden ya no regía?
CREATE FUNCTION planilla.linea_tras_el_cese(la_linea uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT coalesce((
    SELECT rc.periodo_hasta >= planilla.cese_de_la_orden(l.descuento_programado_id)
      FROM planilla.lineas_de_recibo l JOIN planilla.recibos rc ON rc.id = l.recibo_id
     WHERE l.id = la_linea AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid), false);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.linea_tras_el_cese(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.linea_tras_el_cese(uuid) TO arrancar_app;
--> statement-breakpoint
-- ¿Alguien más ya aclaró la duda que frenaba esta línea (S1, R2)? Cuenta lo autorizado después de calcularla y lo
-- rechazado que ya estaba pedido al calcularla: así no basta pedir un cambio sin sentido y que otro lo rechace.
CREATE FUNCTION planilla.duda_aclarada(la_linea uuid)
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
              'corregir_lo_que_pide', 'anular', 'terminar_por_error'))
         OR (a.estado = 'rechazada' AND a.creado_en <= l.creado_en AND a.tipo IN ('corregir_recepcion',
              'corregir_alimentos_atrasados', 'corregir_lo_que_pide', 'terminar', 'anular', 'terminar_por_error'))));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.duda_aclarada(uuid) FROM PUBLIC;
--> statement-breakpoint
-- Lo mínimo en disputa de una línea, que la aplicación puede subir y nunca bajar. Lo retenido tras el cese, entero.
CREATE FUNCTION planilla.piso_de_disputa(la_linea uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT CASE
    WHEN d.clase NOT IN ('embargo_alimentos', 'embargo_comun') THEN 0
    WHEN planilla.linea_tras_el_cese(l.id) THEN l.monto
    WHEN planilla.duda_aclarada(l.id) THEN 0
    ELSE coalesce(l.monto_en_disputa, CASE WHEN planilla.hubo_otro_embargo(l.id) THEN l.monto ELSE 0 END)
  END::numeric(14, 2)
    FROM planilla.lineas_de_recibo l
    JOIN planilla.descuentos_programados d ON d.id = l.descuento_programado_id
   WHERE l.id = la_linea AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.piso_de_disputa(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.piso_de_disputa(uuid) TO arrancar_app;
--> statement-breakpoint
-- Lo pagado de una línea con pagos vigentes, con liberación o sin ella.
CREATE FUNCTION planilla.pagado_de_la_linea(la_linea uuid)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT coalesce(sum(n.monto), 0)::numeric(14, 2) FROM planilla.renglones_de_pago_de_retencion n
    JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
   WHERE n.linea_de_recibo_id = la_linea;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.pagado_de_la_linea(uuid) FROM PUBLIC;
--> statement-breakpoint
-- El nombre con que se entrega al beneficiario de un descuento de la empresa, recortado como se guarda (R11). Recibe el
-- descuento y nunca el tercero: los terceros son de la cuenta y así se leerían nombres de otra empresa.
CREATE FUNCTION planilla.nombre_para_entregar(la_orden uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT left(t.nombre_mostrar, 150) FROM planilla.descuentos_programados d
    JOIN terceros.terceros t ON t.id = d.beneficiario_tercero_id AND t.cuenta_id = d.cuenta_id
   WHERE d.id = la_orden AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.nombre_para_entregar(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.nombre_para_entregar(uuid) TO arrancar_app;
--> statement-breakpoint
-- Lo que detiene a toda la orden (H9): el destino que rige, de la última resolución de su ficha que lo diga, y las órdenes
-- de no pagar, registradas en ella o que la nombren. Con el mismo día de recepción, manda la que no deja pagar.
CREATE FUNCTION planilla.freno_de_la_orden(la_orden uuid)
RETURNS TABLE (destino text, registrado_por uuid, detiene_todo boolean, detenido numeric, desde date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH orden AS (
    SELECT d.id, d.empresa_id, o.entrega_ordenada FROM planilla.descuentos_programados d
      LEFT JOIN planilla.ordenes_de_embargo o ON o.descuento_id = d.id
     WHERE d.id = la_orden AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), regente AS (
    SELECT r.destino_de_lo_retenido AS destino, r.creado_por FROM planilla.resoluciones_de_embargos r, orden
     WHERE r.descuento_id = orden.id AND r.anulada_en IS NULL AND r.destino_de_lo_retenido IS NOT NULL
     ORDER BY r.recibida_el DESC,
       (r.destino_de_lo_retenido IN ('devolver_al_trabajador', 'no_lo_dice') OR (r.destino_de_lo_retenido = 'entregar_al_juzgado'
          AND orden.entrega_ordenada IS DISTINCT FROM 'al_juzgado')) DESC,
       r.creado_en DESC
     LIMIT 1
  ), no_pagar AS (
    SELECT r.monto_alcanzado, r.recibida_el FROM planilla.resoluciones_de_embargos r, orden
     WHERE r.empresa_id = orden.empresa_id AND r.tipo = 'no_pagar' AND r.anulada_en IS NULL
       AND (r.descuento_id = orden.id OR EXISTS (SELECT 1 FROM planilla.ordenes_de_la_resolucion n
             WHERE n.resolucion_id = r.id AND n.descuento_id = orden.id))
  ), liberado AS (
    SELECT coalesce(sum(n.monto), 0) AS monto FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
      JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id
      JOIN planilla.resoluciones_de_embargos r ON r.id = a.resolucion_id
     WHERE n.descuento_id = la_orden AND r.recibida_el >= (SELECT min(x.recibida_el) FROM no_pagar x)
  )
  SELECT (SELECT g.destino FROM regente g), (SELECT g.creado_por FROM regente g),
         coalesce((SELECT bool_or(x.monto_alcanzado IS NULL) FROM no_pagar x), false),
         greatest(coalesce((SELECT sum(x.monto_alcanzado) FROM no_pagar x), 0) - (SELECT l.monto FROM liberado l), 0)::numeric(14, 2),
         (SELECT min(x.recibida_el) FROM no_pagar x)
    FROM orden;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.freno_de_la_orden(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.freno_de_la_orden(uuid) TO arrancar_app;
--> statement-breakpoint
-- ¿Con esta resolución se puede liberar lo frenado de esta línea (H8)? Si nombra órdenes, debe favorecer a la de la línea
-- (R1); si no, estar registrada en ella. No puede ser anterior a una orden de no pagar y, tras el cese, debe decir a quién
-- va y haberse recibido el día del devengo o después.
CREATE FUNCTION planilla.resolucion_permite_liberar(la_resolucion uuid, la_linea uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.lineas_de_recibo l
      JOIN planilla.recibos rc ON rc.id = l.recibo_id
      JOIN planilla.planillas p ON p.id = rc.planilla_id
      JOIN planilla.resoluciones_de_embargos r ON r.id = la_resolucion AND r.empresa_id = l.empresa_id
     WHERE l.id = la_linea AND r.anulada_en IS NULL AND r.tipo <> 'no_pagar'
       AND (r.destino_de_lo_retenido IS NULL OR r.destino_de_lo_retenido IN ('entregar_al_acreedor', 'entregar_al_juzgado'))
       AND CASE WHEN EXISTS (SELECT 1 FROM planilla.ordenes_de_la_resolucion n WHERE n.resolucion_id = r.id)
             THEN EXISTS (SELECT 1 FROM planilla.ordenes_de_la_resolucion n
                           WHERE n.resolucion_id = r.id AND n.descuento_id = l.descuento_programado_id AND n.favorecida)
             ELSE r.descuento_id = l.descuento_programado_id END
       AND NOT EXISTS (
         SELECT 1 FROM planilla.resoluciones_de_embargos q
          WHERE q.empresa_id = l.empresa_id AND q.tipo = 'no_pagar' AND q.anulada_en IS NULL AND q.recibida_el > r.recibida_el
            AND (q.descuento_id = l.descuento_programado_id OR EXISTS (SELECT 1 FROM planilla.ordenes_de_la_resolucion n
                  WHERE n.resolucion_id = q.id AND n.descuento_id = l.descuento_programado_id)))
       AND (NOT planilla.linea_tras_el_cese(l.id) OR (r.destino_de_lo_retenido IS NOT NULL AND r.recibida_el >= p.fecha_de_devengo)));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.resolucion_permite_liberar(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
-- ¿La liberación autorizada todavía sirve (C2)? Su resolución la permite y lo que vio quien autorizó es lo de hoy.
CREATE FUNCTION planilla.liberacion_sirve(la_autorizacion uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.autorizaciones_de_embargos a
      JOIN planilla.descuentos_programados d ON d.id = a.descuento_id
      JOIN planilla.ordenes_de_embargo o ON o.descuento_id = d.id
     WHERE a.id = la_autorizacion AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND a.tipo = 'liberar' AND a.estado = 'autorizada'
       AND planilla.resolucion_permite_liberar(a.resolucion_id, a.linea_de_recibo_id)
       AND o.entrega_ordenada IS NOT DISTINCT FROM a.entrega_vista
       AND o.receptor_ordenado IS NOT DISTINCT FROM a.receptor_visto
       AND o.cuenta_de_entrega IS NOT DISTINCT FROM a.cuenta_vista
       AND o.receptor_fijado_por IS NOT DISTINCT FROM a.receptor_fijado_por_visto
       AND d.beneficiario_tercero_id IS NOT DISTINCT FROM a.beneficiario_visto_id
       AND (a.entrega_vista <> 'al_beneficiario' OR planilla.nombre_para_entregar(d.id) IS NOT DISTINCT FROM a.receptor_visto));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.liberacion_sirve(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.liberacion_sirve(uuid) TO arrancar_app;
--> statement-breakpoint
-- Lo que el usuario de la transacción ya había hecho sobre el dinero de estas líneas de una orden (§43.16 B).
CREATE FUNCTION planilla.coincidencias_al_pagar(la_orden uuid, las_lineas uuid[])
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH quien AS (SELECT nullif(current_setting('app.usuario_id', true), '')::uuid AS usuario),
  orden AS (
    SELECT d.creado_por, o.receptor_fijado_por AS fijo, o.receptor_autorizado_por AS autorizo, f.destino, f.registrado_por
      FROM planilla.descuentos_programados d
      JOIN planilla.ordenes_de_embargo o ON o.descuento_id = d.id
      LEFT JOIN LATERAL planilla.freno_de_la_orden(d.id) f ON true
     WHERE d.id = la_orden AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), aprobaron AS (
    SELECT p.aprobada_por FROM planilla.lineas_de_recibo l
      JOIN planilla.recibos rc ON rc.id = l.recibo_id
      JOIN planilla.planillas p ON p.id = rc.planilla_id
     WHERE l.id = ANY (las_lineas) AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  )
  SELECT coalesce((
    SELECT array_remove(ARRAY[
      CASE WHEN o.creado_por = q.usuario THEN 'registro_la_orden' END,
      CASE WHEN EXISTS (SELECT 1 FROM aprobaron a WHERE a.aprobada_por = q.usuario) THEN 'aprobo_la_planilla' END,
      CASE WHEN o.autorizo IS NULL AND o.fijo = q.usuario THEN 'fijo_el_receptor' END,
      CASE WHEN o.autorizo = q.usuario THEN 'autorizo_el_cambio' END,
      CASE WHEN o.destino IS NOT NULL AND o.registrado_por = q.usuario THEN 'registro_el_destino' END,
      CASE WHEN o.creado_por IS NULL OR o.fijo IS NULL OR EXISTS (SELECT 1 FROM aprobaron a WHERE a.aprobada_por IS NULL)
             OR (o.destino IS NOT NULL AND o.registrado_por IS NULL) THEN 'no_consta' END]::text[], NULL)
      FROM orden o, quien q), ARRAY[]::text[]);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.coincidencias_al_pagar(uuid, uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.coincidencias_al_pagar(uuid, uuid[]) TO arrancar_app;
--> statement-breakpoint
-- El saldo más bajo de lo retenido por entregar de un descuento, en una fecha y en cada fecha posterior con movimiento,
-- con las fechas con que llega a Contabilidad (A1): la reversa de una planilla anulada nunca va antes de su devengo.
-- `por_aprobar` se cuenta como aprobada en su devengo; `por_anular`, como anulada el `anulada_el`. Lee solo las líneas de
-- la orden y las de sus reintegros, por sus índices: nunca todas las de la empresa.
CREATE FUNCTION planilla.saldo_minimo(la_orden uuid, la_fecha date, por_aprobar uuid, por_anular uuid, anulada_el date)
RETURNS numeric LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT l.recibo_id, l.monto FROM planilla.lineas_de_recibo l
     WHERE l.descuento_programado_id = la_orden AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    UNION ALL
    SELECT l.recibo_id, -l.monto FROM planilla.abonos_y_reintegros a
      JOIN planilla.lineas_de_recibo l ON l.novedad_id = a.novedad_id AND l.empresa_id = a.empresa_id
     WHERE a.descuento_id = la_orden AND a.tipo = 'reintegro' AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), en_planillas AS (
    SELECT x.monto, p.fecha_de_devengo AS devengo,
           CASE WHEN p.id = por_anular THEN greatest(anulada_el, p.fecha_de_devengo)
                WHEN p.estado = 'anulada' THEN greatest(p.fecha_de_anulacion, p.fecha_de_devengo) END AS anulacion
      FROM suyas x
      JOIN planilla.recibos rc ON rc.id = x.recibo_id
      JOIN planilla.planillas p ON p.id = rc.planilla_id
     WHERE (p.estado IN ('aprobada', 'pagada') AND rc.vigente) OR (p.estado = 'anulada' AND p.aprobada_en IS NOT NULL)
        OR (p.id = por_aprobar AND rc.vigente)
  ), directos AS (
    SELECT a.monto, coalesce(a.fecha_de_pago, a.fecha) AS dia, a.estado, a.fecha_de_anulacion
      FROM planilla.abonos_y_reintegros a
     WHERE a.descuento_id = la_orden AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND a.tipo = 'reintegro' AND a.novedad_id IS NULL
       AND a.estado <> 'por_pagar' AND NOT (a.estado = 'anulado' AND a.forma = 'por_banco')
  ), pagados AS (
    SELECT n.monto, g.fecha, g.estado, g.fecha_de_anulacion FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id
     WHERE n.descuento_id = la_orden AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), movimientos (dia, delta) AS (
    SELECT devengo, monto FROM en_planillas
    UNION ALL SELECT anulacion, -monto FROM en_planillas WHERE anulacion IS NOT NULL
    UNION ALL SELECT dia, -monto FROM directos
    UNION ALL SELECT fecha_de_anulacion, monto FROM directos WHERE estado = 'anulado'
    UNION ALL SELECT fecha, -monto FROM pagados
    UNION ALL SELECT fecha_de_anulacion, monto FROM pagados WHERE estado = 'anulado'
    UNION ALL SELECT la_fecha, 0
  ), saldos AS (
    SELECT m.dia, sum(sum(m.delta)) OVER (ORDER BY m.dia) AS saldo FROM movimientos m GROUP BY m.dia
  )
  SELECT coalesce(min(c.saldo), 0)::numeric(14, 2) FROM saldos c WHERE c.dia >= la_fecha;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.saldo_minimo(uuid, date, uuid, uuid, date) FROM PUBLIC;
--> statement-breakpoint
CREATE FUNCTION planilla.menor_sin_entregar_desde(la_orden uuid, la_fecha date, por_aprobar uuid DEFAULT NULL)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT planilla.saldo_minimo(la_orden, la_fecha, por_aprobar, NULL, NULL);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.menor_sin_entregar_desde(uuid, date, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.menor_sin_entregar_desde(uuid, date, uuid) TO arrancar_app;
--> statement-breakpoint
-- Los descuentos para un tercero con retención o reintegro en una planilla.
CREATE FUNCTION planilla.descuentos_de_terceros_de(la_planilla uuid)
RETURNS TABLE (descuento_id uuid, con_reintegro boolean)
LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT l.descuento_programado_id AS retenido, a.descuento_id AS devuelto
      FROM planilla.recibos rc
      JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
      LEFT JOIN planilla.abonos_y_reintegros a ON a.novedad_id = l.novedad_id AND a.tipo = 'reintegro' AND a.estado <> 'anulado'
     WHERE rc.planilla_id = la_planilla AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), todos AS (
    SELECT retenido AS id, false AS devuelto FROM suyas WHERE retenido IS NOT NULL
    UNION ALL SELECT devuelto, true FROM suyas WHERE devuelto IS NOT NULL
  )
  SELECT t.id, bool_or(t.devuelto) FROM todos t
    JOIN planilla.descuentos_programados d ON d.id = t.id
     AND d.clase IN ('embargo_alimentos', 'embargo_comun', 'cuota_sindical', 'prestamo_de_tercero', 'otro_voluntario')
   GROUP BY t.id;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.descuentos_de_terceros_de(uuid) FROM PUBLIC;
--> statement-breakpoint
-- Los descuentos para un tercero cuyo reintegro va en esta planilla y dejaría la cuenta deudora al aprobarla.
CREATE FUNCTION planilla.reintegros_sin_fecha_posible(la_planilla uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT t.descuento_id FROM planilla.planillas p, planilla.descuentos_de_terceros_de(la_planilla) t
   WHERE p.id = la_planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND t.con_reintegro
     AND planilla.saldo_minimo(t.descuento_id, p.fecha_de_devengo, p.id, NULL, NULL) < 0;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.reintegros_sin_fecha_posible(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reintegros_sin_fecha_posible(uuid) TO arrancar_app;
--> statement-breakpoint
-- El primer día desde el que anular la planilla no deja deudora ninguna cuenta; nulo si no hay ninguno.
CREATE FUNCTION planilla.fecha_minima_para_anular_planilla(la_planilla uuid)
RETURNS date LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH propias AS (
    SELECT n.pago_id FROM planilla.recibos rc
      JOIN planilla.lineas_de_recibo l ON l.recibo_id = rc.id
      JOIN planilla.renglones_de_pago_de_retencion n ON n.linea_de_recibo_id = l.id
     WHERE rc.planilla_id = la_planilla AND rc.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), base AS (
    SELECT greatest(p.fecha_de_devengo, (SELECT max(g.fecha_de_anulacion) FROM planilla.pagos_de_retenciones g
             WHERE g.id IN (SELECT pago_id FROM propias))) AS dia
      FROM planilla.planillas p
     WHERE p.id = la_planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND NOT EXISTS (SELECT 1 FROM planilla.pagos_de_retenciones g
                        WHERE g.id IN (SELECT pago_id FROM propias) AND g.estado = 'vigente')
  ), movidos AS (
    SELECT descuento_id AS id FROM planilla.descuentos_de_terceros_de(la_planilla)
  ), candidatas AS (
    SELECT dia FROM base
    UNION SELECT unnest(ARRAY[p.fecha_de_devengo, p.fecha_de_anulacion]) FROM planilla.lineas_de_recibo l
      JOIN planilla.recibos rc ON rc.id = l.recibo_id JOIN planilla.planillas p ON p.id = rc.planilla_id
     WHERE l.descuento_programado_id IN (SELECT id FROM movidos)
    UNION SELECT unnest(ARRAY[coalesce(a.fecha_de_pago, a.fecha), a.fecha_de_anulacion]) FROM planilla.abonos_y_reintegros a
     WHERE a.descuento_id IN (SELECT id FROM movidos)
    UNION SELECT unnest(ARRAY[g.fecha, g.fecha_de_anulacion]) FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id WHERE n.descuento_id IN (SELECT id FROM movidos)
  )
  -- De la más temprana en adelante y se detiene en la primera que sirve (`OFFSET 0`: ordena antes de medir).
  SELECT x.dia FROM (SELECT c.dia FROM candidatas c, base b WHERE c.dia >= b.dia ORDER BY c.dia OFFSET 0) x
   WHERE NOT EXISTS (SELECT 1 FROM movidos m
     WHERE planilla.saldo_minimo(m.id, x.dia, NULL, la_planilla, x.dia) < 0)
   LIMIT 1;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.fecha_minima_para_anular_planilla(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.fecha_minima_para_anular_planilla(uuid) TO arrancar_app;
--> statement-breakpoint
-- Para Bancos, sin depender del alcance: ¿un pago de retenciones vigente respalda este movimiento?
CREATE FUNCTION planilla.respalda_pago_de_retencion(el_movimiento uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (SELECT 1 FROM planilla.pagos_de_retenciones g
                  WHERE g.movimiento_id = el_movimiento AND g.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND g.estado = 'vigente');
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.respalda_pago_de_retencion(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.respalda_pago_de_retencion(uuid) TO arrancar_app;
--> statement-breakpoint
-- Cuántas líneas hay detrás de un pago o, sin él, de lo acreditado a un receptor: para compararlas con las visibles.
CREATE FUNCTION planilla.lineas_de_la_retencion(el_beneficiario uuid, el_pago uuid)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT CASE WHEN el_pago IS NOT NULL THEN
      (SELECT count(DISTINCT n.linea_de_recibo_id) FROM planilla.renglones_de_pago_de_retencion n
        WHERE n.pago_id = el_pago AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
    ELSE
      (SELECT count(*) FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
         JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
        WHERE l.beneficiario_acreditado_id = el_beneficiario AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid)
    END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.lineas_de_la_retencion(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.lineas_de_la_retencion(uuid, uuid) TO arrancar_app;
--> statement-breakpoint
-- A3: cuántos pagos sin banco y que no fueron en efectivo tienen partida o reversa en el rango. Solo la cantidad.
CREATE FUNCTION planilla.pagos_de_retencion_sin_efectivo(fecha_inicial date, fecha_final date)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*) FROM planilla.pagos_de_retenciones g
   WHERE g.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND g.forma = 'sin_banco' AND g.medio_real <> 'efectivo'
     AND ((g.estado = 'vigente' AND g.fecha BETWEEN fecha_inicial AND fecha_final)
       OR (g.estado = 'anulado' AND date_trunc('month', g.fecha) <> date_trunc('month', g.fecha_de_anulacion)
         AND (g.fecha BETWEEN fecha_inicial AND fecha_final OR g.fecha_de_anulacion BETWEEN fecha_inicial AND fecha_final)));
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.pagos_de_retencion_sin_efectivo(date, date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.pagos_de_retencion_sin_efectivo(date, date) TO arrancar_app;
--> statement-breakpoint
-- Resta también lo pagado al tercero.
CREATE OR REPLACE FUNCTION planilla.retenido_sin_entregar(descuento uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (
    (SELECT coalesce(sum(l.monto), 0) FROM planilla.lineas_de_recibo l
       JOIN planilla.recibos rc ON rc.id = l.recibo_id
       JOIN planilla.planillas p ON p.id = rc.planilla_id
      WHERE l.descuento_programado_id = descuento AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
        AND rc.vigente AND p.estado IN ('aprobada', 'pagada'))
    - (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
        WHERE a.descuento_id = descuento AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND a.tipo = 'reintegro' AND a.estado IN ('vigente', 'por_pagar'))
    - (SELECT coalesce(sum(n.monto), 0) FROM planilla.renglones_de_pago_de_retencion n
        JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
       WHERE n.descuento_id = descuento AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid))::numeric(14, 2);
$$;
--> statement-breakpoint
-- R6: lo pagado con liberación sigue contando: al anularse el pago, ese dinero vuelve.
CREATE OR REPLACE FUNCTION planilla.retenido_en_la_empresa(descuento uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (planilla.retenido_sin_entregar(descuento)
    + (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
        WHERE a.descuento_id = descuento AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND a.tipo = 'reintegro'
          AND (a.estado = 'por_pagar'
            OR (a.estado = 'vigente' AND a.novedad_id IS NOT NULL AND NOT planilla.novedad_pagada(a.novedad_id))))
    + (SELECT coalesce(sum(n.monto), 0) FROM planilla.renglones_de_pago_de_retencion n
        JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
       WHERE n.descuento_id = descuento AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
         AND n.autorizacion_id IS NOT NULL))::numeric(14, 2);
$$;
--> statement-breakpoint
-- La terminada por error deja de contar; y el día del cierre es el de Guatemala.
CREATE OR REPLACE FUNCTION planilla.orden_que_cuenta(descuento uuid, desde_el date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.descuentos_programados d
     WHERE d.id = descuento AND d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND d.clase IN ('embargo_alimentos', 'embargo_comun')
       AND (d.estado = 'vigente'
         OR (d.estado = 'terminado' AND d.causa_del_cierre IS DISTINCT FROM 'error_de_registro'
           AND ((d.actualizado_en AT TIME ZONE 'America/Guatemala')::date >= desde_el OR EXISTS (
              SELECT 1 FROM planilla.lineas_de_recibo l
                JOIN planilla.recibos rc ON rc.id = l.recibo_id
                JOIN planilla.planillas p ON p.id = rc.planilla_id
               WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.estado IN ('aprobada', 'pagada')
                 AND rc.periodo_hasta >= desde_el)))
         OR (d.estado = 'anulado' AND NOT EXISTS (
              SELECT 1 FROM planilla.autorizaciones_de_embargos a
               WHERE a.descuento_id = d.id AND a.tipo = 'anular' AND a.estado = 'autorizada'))));
$$;
--> statement-breakpoint
-- R2: deja de retener también con la terminación autorizada o directa; por error, por autorizar, en todos los períodos.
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
        (jsonb_agg(a.cambio -> 'nuevo') FILTER (WHERE a.estado = 'solicitada' AND a.tipo = 'corregir_lo_que_pide')) -> 0 AS pide,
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
    WHEN 'terminar' THEN ARRAY['estado', 'causa_del_cierre']
    WHEN 'anular' THEN ARRAY['estado', 'causa_del_cierre']
    WHEN 'terminar_por_error' THEN ARRAY['estado', 'causa_del_cierre']
    ELSE ARRAY[]::text[]
  END;
$$;
--> statement-breakpoint
-- Cerrar por error de registro pide siempre su propia autorización, compita o no y haya o no dinero.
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
     AND (planilla.embargo_compite(d.id, 'corregir_lo_que_pide')
       OR (de_embargo AND 'fecha_de_inicio' = ANY (cambian))) THEN
    tipos := tipos || 'corregir_lo_que_pide'::text;
  END IF;
  RETURN tipos;
END;
$$;
--> statement-breakpoint
-- H5: cuenta lo que no se ha pagado, y nada de lo posterior al cese ni de una orden cerrada por error.
CREATE OR REPLACE FUNCTION planilla.devolvible_de_embargo(descuento uuid, sin uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT (
    (SELECT coalesce(sum(l.monto - planilla.pagado_de_la_linea(l.id)), 0) FROM planilla.lineas_de_recibo l
       JOIN planilla.recibos rc ON rc.id = l.recibo_id
       JOIN planilla.planillas p ON p.id = rc.planilla_id
      WHERE l.descuento_programado_id = descuento AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
        AND rc.vigente AND p.estado IN ('aprobada', 'pagada') AND NOT planilla.hubo_otro_embargo(l.id)
        AND NOT planilla.linea_tras_el_cese(l.id) AND NOT planilla.orden_por_error(descuento))
    - (SELECT coalesce(sum(a.monto), 0) FROM planilla.abonos_y_reintegros a
        WHERE a.descuento_id = descuento AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
          AND a.tipo = 'reintegro' AND a.estado IN ('vigente', 'por_pagar') AND a.id IS DISTINCT FROM sin))::numeric(14, 2);
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.fecha_minima_de_devolucion(autorizacion uuid, devuelto_en_total numeric)
RETURNS date LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT greatest(
    (a.resuelta_en AT TIME ZONE 'America/Guatemala')::date,
    (SELECT min(x.fecha_de_devengo) FROM (
       SELECT p.fecha_de_devengo,
              sum(l.monto - planilla.pagado_de_la_linea(l.id)) OVER (ORDER BY p.fecha_de_devengo, l.id) AS acumulado
         FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id
         JOIN planilla.planillas p ON p.id = rc.planilla_id
        WHERE l.descuento_programado_id = a.descuento_id AND l.empresa_id = a.empresa_id AND rc.vigente
          AND p.estado IN ('aprobada', 'pagada') AND NOT planilla.hubo_otro_embargo(l.id) AND NOT planilla.linea_tras_el_cese(l.id)
          AND NOT planilla.orden_por_error(a.descuento_id)) x
      WHERE x.acumulado >= devuelto_en_total))
    FROM planilla.autorizaciones_de_embargos a
   WHERE a.id = autorizacion AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid;
$$;
--> statement-breakpoint
-- Lo ya entregado al tercero tampoco respalda un reintegro.
CREATE OR REPLACE FUNCTION planilla.hay_reintegros_sin_respaldo(planilla uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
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
         + (SELECT coalesce(sum(n.monto), 0) FROM planilla.renglones_de_pago_de_retencion n
              JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
             WHERE n.descuento_id = d.id)
         > (SELECT coalesce(sum(l.monto), 0)
              FROM planilla.lineas_de_recibo l
              JOIN planilla.recibos rc ON rc.id = l.recibo_id
              JOIN planilla.planillas p ON p.id = rc.planilla_id
             WHERE l.descuento_programado_id = d.id AND rc.vigente AND p.id <> planilla
               AND p.estado IN ('aprobada', 'pagada')));
$$;
--> statement-breakpoint
-- C1: quien fijó el receptor no autoriza su liberación.
CREATE OR REPLACE FUNCTION planilla.exigir_otra_persona(a planilla.autorizaciones_de_embargos, usuario uuid)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  d planilla.descuentos_programados%ROWTYPE;
  fijo uuid;
BEGIN
  SELECT * INTO d FROM planilla.descuentos_programados WHERE id = a.descuento_id;
  IF a.tipo = 'liberar' THEN
    SELECT o.receptor_fijado_por INTO fijo FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = a.descuento_id;
    IF fijo IS NULL THEN RAISE EXCEPTION 'receptor_sin_autor' USING ERRCODE = 'AR010'; END IF;
    IF fijo = usuario THEN RAISE EXCEPTION 'fijo_el_receptor' USING ERRCODE = 'AR010'; END IF;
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
-- H8, R9: lo que se pide liberar es de una línea aprobada, de una orden que se puede pagar, con una resolución que lo
-- permite y sin pasar de la línea, contando lo pedido, lo autorizado que sirve y lo pagado con lo que ya no sirve.
CREATE FUNCTION planilla.verificar_liberacion(a planilla.autorizaciones_de_embargos)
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
            AND NOT planilla.liberacion_sirve(n.autorizacion_id)), 0) INTO tomado;
  IF a.monto > a.en_disputa_medido OR a.en_disputa_medido > l.monto OR tomado + a.monto > l.monto THEN
    RAISE EXCEPTION 'liberacion_excede_la_linea' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_liberacion(planilla.autorizaciones_de_embargos) FROM PUBLIC;
--> statement-breakpoint
-- M2: nombrar no es levantar. Solo termina la orden una resolución registrada en su propia ficha.
CREATE FUNCTION planilla.verificar_resolucion_de_la_ficha(a planilla.autorizaciones_de_embargos)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
                  WHERE r.id = a.resolucion_id AND r.descuento_id = a.descuento_id AND r.anulada_en IS NULL) THEN
    RAISE EXCEPTION 'resolucion_de_otra_orden' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_resolucion_de_la_ficha(planilla.autorizaciones_de_embargos) FROM PUBLIC;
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
          AND o.tipo IN ('liberar', 'devolver') AND o.estado = 'autorizada') THEN
    RAISE EXCEPTION 'autorizacion_que_no_se_quita' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo IN ('liberar', 'devolver') AND planilla.orden_por_error(a.descuento_id) THEN
    RAISE EXCEPTION 'orden_por_error' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'liberar' THEN PERFORM planilla.verificar_liberacion(a); END IF;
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
-- Lo que se revisa al autorizar, además de quién: se repite la verificación y, al liberar, la base copia lo que se vio.
CREATE FUNCTION planilla.revisar_al_autorizar(a planilla.autorizaciones_de_embargos)
RETURNS planilla.autorizaciones_de_embargos LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF a.tipo IN ('liberar', 'terminar_por_error') THEN
    PERFORM planilla.verificar_solicitud_de_embargo(a);
    IF a.documento_revisado IS NOT TRUE THEN RAISE EXCEPTION 'falta_revisar_el_documento' USING ERRCODE = 'AR010'; END IF;
  END IF;
  IF a.tipo = 'terminar' THEN PERFORM planilla.verificar_resolucion_de_la_ficha(a); END IF;
  IF a.tipo = 'cambiar_entrega' AND a.resolucion_id IS NULL AND a.documento_revisado IS NOT TRUE
     AND a.cambio -> 'anterior' ->> 'entrega_ordenada' = 'no_lo_dice' AND EXISTS (
       SELECT 1 FROM planilla.ordenes_de_embargo o WHERE o.descuento_id = a.descuento_id AND NOT o.por_completar) THEN
    RAISE EXCEPTION 'entrega_sin_resolucion' USING ERRCODE = 'AR010';
  END IF;
  IF a.tipo = 'liberar' THEN
    SELECT o.entrega_ordenada, o.receptor_ordenado, o.cuenta_de_entrega, o.receptor_fijado_por, d.beneficiario_tercero_id
      INTO a.entrega_vista, a.receptor_visto, a.cuenta_vista, a.receptor_fijado_por_visto, a.beneficiario_visto_id
      FROM planilla.ordenes_de_embargo o JOIN planilla.descuentos_programados d ON d.id = o.descuento_id
     WHERE o.descuento_id = a.descuento_id;
    IF a.entrega_vista = 'al_beneficiario'
       AND planilla.nombre_para_entregar(a.descuento_id) IS DISTINCT FROM a.receptor_visto THEN
      RAISE EXCEPTION 'liberacion_ya_no_sirve' USING ERRCODE = 'AR010';
    END IF;
  END IF;
  RETURN a;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.revisar_al_autorizar(planilla.autorizaciones_de_embargos) FROM PUBLIC;
--> statement-breakpoint
-- H7: tampoco queda sin efecto con pagos vigentes que la usen.
CREATE OR REPLACE FUNCTION planilla.proteger_autorizacion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  libres text[] := ARRAY['localidad_id', 'grupo_de_pago_id', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'solicitada' OR NEW.resuelta_por IS NOT NULL OR NEW.resuelta_en IS NOT NULL
       OR NEW.motivo_de_resolucion IS NOT NULL
       OR num_nonnulls(NEW.entrega_vista, NEW.receptor_visto, NEW.cuenta_vista, NEW.beneficiario_visto_id,
            NEW.receptor_fijado_por_visto, NEW.documento_revisado) > 0 THEN
      RAISE EXCEPTION 'autorizacion_nace_solicitada' USING ERRCODE = 'AR010';
    END IF;
    PERFORM planilla.verificar_solicitud_de_embargo(NEW);
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) THEN RETURN NEW; END IF;
  IF usuario IS NULL THEN RAISE EXCEPTION 'embargo_sin_usuario' USING ERRCODE = 'AR010'; END IF;
  IF OLD.estado = 'solicitada' AND NEW.estado IN ('autorizada', 'rechazada') THEN
    IF NEW.estado = 'autorizada' THEN PERFORM planilla.exigir_otra_persona(OLD, usuario); END IF;
    IF OLD.creado_por = usuario THEN RAISE EXCEPTION 'autoriza_otra_persona' USING ERRCODE = 'AR010'; END IF;
    IF NEW.estado = 'autorizada' THEN NEW := planilla.revisar_al_autorizar(NEW); END IF;
  ELSIF OLD.estado = 'solicitada' AND NEW.estado = 'retirada' THEN
    IF OLD.creado_por <> usuario THEN RAISE EXCEPTION 'solo_retira_quien_solicito' USING ERRCODE = 'AR010'; END IF;
  ELSIF OLD.estado = 'autorizada' AND NEW.estado = 'sin_efecto' THEN
    IF NOT EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos q
                    WHERE q.deja_sin_efecto_a_id = OLD.id AND q.tipo = 'quitar_autorizacion'
                      AND q.estado = 'autorizada' AND q.resuelta_en = now())
       OR EXISTS (SELECT 1 FROM planilla.abonos_y_reintegros b
                   WHERE b.autorizacion_id = OLD.id AND b.estado <> 'anulado')
       OR EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
                    JOIN planilla.pagos_de_retenciones g ON g.id = n.pago_id AND g.estado = 'vigente'
                   WHERE n.autorizacion_id = OLD.id) THEN
      RAISE EXCEPTION 'autorizacion_que_no_se_quita' USING ERRCODE = 'AR010';
    END IF;
    NEW.resuelta_por := OLD.resuelta_por;
    NEW.resuelta_en := OLD.resuelta_en;
    NEW.motivo_de_resolucion := OLD.motivo_de_resolucion;
    RETURN NEW;
  ELSE
    RAISE EXCEPTION 'autorizacion_ya_resuelta' USING ERRCODE = 'AR010';
  END IF;
  NEW.resuelta_por := usuario;
  NEW.resuelta_en := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- S3, R3: con dinero en la empresa, otra persona anula las que fijan el destino o el cese. La del cierre no se anula.
CREATE OR REPLACE FUNCTION planilla.proteger_resolucion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  libres text[] := ARRAY['localidad_id', 'grupo_de_pago_id', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) THEN RETURN NEW; END IF;
  IF OLD.anulada_en IS NOT NULL OR NEW.anulada_en IS NULL THEN
    RAISE EXCEPTION 'resolucion_no_se_reescribe' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.descuentos_programados d WHERE d.resolucion_de_cierre_id = OLD.id) THEN
    RAISE EXCEPTION 'resolucion_sustenta_un_cierre' USING ERRCODE = 'AR010';
  END IF;
  IF usuario IS NULL OR ((OLD.tipo = 'no_pagar' OR (planilla.retenido_en_la_empresa(OLD.descuento_id) > 0 AND (
        OLD.tipo = 'levantamiento'
        OR coalesce(OLD.destino_de_lo_retenido IN ('devolver_al_trabajador', 'no_lo_dice', 'entregar_al_juzgado'), false))))
      AND (OLD.creado_por IS NULL OR OLD.creado_por = usuario)) THEN
    RAISE EXCEPTION 'resolucion_la_anula_otra_persona' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos a
              WHERE a.resolucion_id = OLD.id AND a.estado IN ('solicitada', 'autorizada')) THEN
    RAISE EXCEPTION 'resolucion_en_uso' USING ERRCODE = 'AR010';
  END IF;
  NEW.anulada_en := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- R8: la autorización exacta, de la que salen quien pidió y quien autorizó.
CREATE FUNCTION planilla.id_de_la_autorizacion_exacta(descuento uuid, tipo_buscado text, antes jsonb, despues jsonb)
RETURNS uuid LANGUAGE sql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT a.id FROM planilla.autorizaciones_de_embargos a
   WHERE a.descuento_id = descuento AND a.tipo = tipo_buscado AND a.estado = 'autorizada' AND a.resuelta_en = now()
     AND NOT EXISTS (
       SELECT 1 FROM unnest(planilla.columnas_de_autorizacion(tipo_buscado)) c
        WHERE despues ? c AND antes -> c IS DISTINCT FROM despues -> c AND NOT coalesce(a.cambio -> 'nuevo' ? c, false))
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_each(a.cambio -> 'nuevo') n
        WHERE despues ? n.key AND NOT planilla.mismo_valor(despues -> n.key, n.value))
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_each(a.cambio -> 'anterior') v
        WHERE antes ? v.key AND NOT planilla.mismo_valor(antes -> v.key, v.value))
   LIMIT 1;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.id_de_la_autorizacion_exacta(uuid, text, jsonb, jsonb) FROM PUBLIC;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.autorizacion_exacta(descuento uuid, tipo_buscado text, antes jsonb, despues jsonb)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT a.creado_por FROM planilla.autorizaciones_de_embargos a
   WHERE a.id = planilla.id_de_la_autorizacion_exacta(descuento, tipo_buscado, antes, despues);
$$;
--> statement-breakpoint
-- Disparador 5: además anota quién autorizó la entrega que rige.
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
         AND planilla.autorizacion_exacta(d.id, tipo_revisado, to_jsonb(OLD), to_jsonb(NEW)) IS NULL THEN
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
CREATE OR REPLACE FUNCTION planilla.anotar_quien_fijo_el_beneficiario()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  UPDATE planilla.ordenes_de_embargo o
     SET receptor_fijado_por = coalesce(nullif(current_setting('app.usuario_id', true), '')::uuid, o.receptor_fijado_por),
         receptor_autorizado_por = NULL,
         receptor_ordenado = CASE WHEN o.entrega_ordenada = 'al_beneficiario'
           THEN planilla.nombre_para_entregar(NEW.id) ELSE o.receptor_ordenado END
   WHERE o.descuento_id = NEW.id AND o.empresa_id = NEW.empresa_id;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
-- N2: un embargo no nace con resolución de cierre.
CREATE OR REPLACE FUNCTION planilla.fijar_autoria_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
BEGIN
  IF usuario IS NULL THEN RAISE EXCEPTION 'embargo_sin_usuario' USING ERRCODE = 'AR010'; END IF;
  NEW.creado_por := usuario;
  NEW.creado_en := CASE WHEN TG_TABLE_NAME = 'descuentos_programados' THEN clock_timestamp() ELSE now() END;
  IF TG_TABLE_NAME = 'ordenes_de_embargo' THEN
    NEW.receptor_fijado_por := usuario;
    NEW.receptor_autorizado_por := NULL;
  END IF;
  IF TG_TABLE_NAME = 'descuentos_programados' THEN
    IF NEW.resolucion_de_cierre_id IS NOT NULL THEN RAISE EXCEPTION 'causa_del_cierre_fija' USING ERRCODE = 'AR010'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- A mano, un embargo se termina con la resolución de su ficha que manda cesar (M2), o por error de registro con su
-- autorización. Los cierres de planilla no llegan aquí.
CREATE FUNCTION planilla.exigir_causa_de_la_terminacion(antes planilla.descuentos_programados, despues planilla.descuentos_programados)
RETURNS void LANGUAGE plpgsql STABLE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  autorizacion uuid;
BEGIN
  IF despues.causa_del_cierre = 'manual' THEN
    IF NOT EXISTS (SELECT 1 FROM planilla.resoluciones_de_embargos r
                    WHERE r.id = despues.resolucion_de_cierre_id AND r.descuento_id = despues.id AND r.anulada_en IS NULL)
       OR NOT planilla.ordena_cesar(despues.resolucion_de_cierre_id) THEN
      RAISE EXCEPTION 'resolucion_requerida' USING ERRCODE = 'AR010';
    END IF;
    autorizacion := planilla.id_de_la_autorizacion_exacta(antes.id, 'terminar', to_jsonb(antes), to_jsonb(despues));
    IF autorizacion IS NOT NULL AND EXISTS (SELECT 1 FROM planilla.autorizaciones_de_embargos a
         WHERE a.id = autorizacion AND a.resolucion_id IS DISTINCT FROM despues.resolucion_de_cierre_id) THEN
      RAISE EXCEPTION 'cambio_sin_autorizar' USING ERRCODE = 'AR010';
    END IF;
  ELSIF despues.causa_del_cierre = 'error_de_registro' THEN
    IF planilla.id_de_la_autorizacion_exacta(antes.id, 'terminar_por_error', to_jsonb(antes), to_jsonb(despues)) IS NULL THEN
      RAISE EXCEPTION 'cambio_sin_autorizar' USING ERRCODE = 'AR010';
    END IF;
  ELSE
    RAISE EXCEPTION 'cambio_sin_autorizar' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.exigir_causa_de_la_terminacion(planilla.descuentos_programados, planilla.descuentos_programados) FROM PUBLIC;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_hecho_que_ordena()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  tipos text[];
  tipo_revisado text;
BEGIN
  -- M1: la resolución del cierre solo se escribe al terminar a mano, y ya no cambia.
  IF NEW.resolucion_de_cierre_id IS DISTINCT FROM OLD.resolucion_de_cierre_id
     AND NOT (OLD.estado = 'vigente' AND NEW.estado = 'terminado' AND NEW.causa_del_cierre IS NOT DISTINCT FROM 'manual') THEN
    RAISE EXCEPTION 'causa_del_cierre_fija' USING ERRCODE = 'AR010';
  END IF;
  IF OLD.estado = 'vigente' AND NEW.estado = 'terminado' AND NOT planilla.es_cierre_de_planilla(NEW) THEN
    PERFORM planilla.exigir_causa_de_la_terminacion(OLD, NEW);
  END IF;
  IF NEW.estado = 'anulado' AND OLD.estado <> 'anulado' THEN
    NEW.anulado_por := coalesce(nullif(current_setting('app.usuario_id', true), '')::uuid, NEW.anulado_por);
  END IF;
  tipos := planilla.tipos_por_autorizar(OLD.id, to_jsonb(NEW));
  IF planilla.es_cierre_de_planilla(NEW) THEN tipos := array_remove(tipos, 'terminar'); END IF;
  FOREACH tipo_revisado IN ARRAY tipos LOOP
    IF planilla.autorizacion_exacta(OLD.id, tipo_revisado, to_jsonb(OLD), to_jsonb(NEW)) IS NULL THEN
      RAISE EXCEPTION 'cambio_sin_autorizar' USING ERRCODE = 'AR010';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- La resolución del cierre acompaña al estado; cuándo cambia lo decide `proteger_hecho_que_ordena`.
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
  IF OLD.clase IN ('embargo_alimentos', 'embargo_comun') AND NEW.estado = OLD.estado
     AND (to_jsonb(NEW) - libres - fechas) = (to_jsonb(OLD) - libres - fechas)
     AND (NEW.fecha_de_notificacion IS NOT DISTINCT FROM OLD.fecha_de_notificacion
       OR planilla.autorizacion_exacta(OLD.id, 'corregir_recepcion', to_jsonb(OLD), to_jsonb(NEW)) IS NOT NULL)
     AND (NEW.alimentos_atrasados_desde IS NOT DISTINCT FROM OLD.alimentos_atrasados_desde
       OR planilla.autorizacion_exacta(OLD.id, 'corregir_alimentos_atrasados', to_jsonb(OLD), to_jsonb(NEW)) IS NOT NULL) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'descuento_con_aplicaciones' USING ERRCODE = 'AR010';
END;
$$;
--> statement-breakpoint
-- El candado antes de medir.
CREATE OR REPLACE FUNCTION planilla.proteger_devolucion_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  a planilla.autorizaciones_de_embargos%ROWTYPE;
  usado numeric(14, 2);
  minima date;
BEGIN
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
  IF NEW.forma = 'cheque' THEN RAISE EXCEPTION 'devolucion_sin_cheque' USING ERRCODE = 'AR010'; END IF;
  SELECT coalesce(sum(r.monto), 0) INTO usado FROM planilla.abonos_y_reintegros r
   WHERE r.autorizacion_id = a.id AND r.estado <> 'anulado' AND r.id <> NEW.id;
  IF usado + NEW.monto > a.monto THEN
    RAISE EXCEPTION 'devolucion_excede_lo_autorizado' USING ERRCODE = 'AR010';
  END IF;
  IF NEW.monto > planilla.devolvible_de_embargo(NEW.descuento_id, NEW.id) THEN
    RAISE EXCEPTION 'autorizacion_desactualizada' USING ERRCODE = 'AR010';
  END IF;
  SELECT coalesce(sum(r.monto), 0) + NEW.monto INTO usado FROM planilla.abonos_y_reintegros r
   WHERE r.descuento_id = NEW.descuento_id AND r.tipo = 'reintegro' AND r.estado <> 'anulado' AND r.id <> NEW.id;
  minima := planilla.fecha_minima_de_devolucion(a.id, usado);
  IF coalesce(NEW.fecha_de_pago, NEW.fecha) < minima OR (TG_OP = 'INSERT' AND NEW.fecha < minima) THEN
    RAISE EXCEPTION 'devolucion_con_fecha_anterior' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- Disparador 11: además las fechas.
CREATE OR REPLACE FUNCTION planilla.verificar_tope_del_reintegro()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NEW.tipo <> 'reintegro' THEN RETURN NULL; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NOT (OLD.estado = 'por_pagar' AND NEW.estado = 'vigente') THEN RETURN NULL; END IF;
  END IF;
  IF NEW.estado = 'anulado' OR NOT EXISTS (SELECT 1 FROM planilla.descuentos_programados d
       WHERE d.id = NEW.descuento_id AND d.empresa_id = NEW.empresa_id
         AND d.clase NOT IN ('anticipo', 'deuda_con_el_patrono')) THEN
    RETURN NULL;
  END IF;
  PERFORM planilla.bloquear_retenciones(ARRAY[NEW.descuento_id], ARRAY[]::uuid[]);
  IF planilla.retenido_sin_entregar(NEW.descuento_id) < 0 THEN
    RAISE EXCEPTION 'reintegro_excede_lo_retenido' USING ERRCODE = 'AR010';
  END IF;
  -- Las fechas del que sale fuera de la planilla: el que va en ella se mide al aprobarla (disparador 9 b).
  IF NEW.novedad_id IS NULL AND NEW.estado = 'vigente' AND (
       coalesce(NEW.fecha_de_pago, NEW.fecha) < (SELECT max(g.fecha_de_anulacion) FROM planilla.pagos_de_retenciones g
          JOIN planilla.renglones_de_pago_de_retencion n ON n.pago_id = g.id WHERE n.descuento_id = NEW.descuento_id)
       OR planilla.menor_sin_entregar_desde(NEW.descuento_id, coalesce(NEW.fecha_de_pago, NEW.fecha)) < 0) THEN
    RAISE EXCEPTION 'reintegro_con_fecha_anterior' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
-- Disparador 12a: el pago nace vigente y solo se anula; lo demás que cambia es el comprobante.
CREATE FUNCTION planilla.proteger_pago_de_retencion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  libres text[] := ARRAY['localidad_id', 'grupo_de_pago_id', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'vigente'
       OR num_nonnulls(NEW.fecha_de_anulacion, NEW.motivo_de_anulacion, NEW.anulado_por, NEW.anulado_en) > 0 THEN
      RAISE EXCEPTION 'pago_nace_vigente' USING ERRCODE = 'AR010';
    END IF;
    NEW.de_embargo := NEW.descuento_id IS NOT NULL;
    IF NEW.de_embargo THEN PERFORM planilla.bloquear_retenciones(ARRAY[NEW.descuento_id], ARRAY[]::uuid[]); END IF;
    RETURN NEW;
  END IF;
  -- R4: la cascada al mover al trabajador pasa, también en un pago anulado.
  IF (to_jsonb(NEW) - libres) = (to_jsonb(OLD) - libres) THEN RETURN NEW; END IF;
  IF OLD.estado = 'anulado' THEN RAISE EXCEPTION 'pago_no_se_reescribe' USING ERRCODE = 'AR010'; END IF;
  IF NEW.estado = 'anulado' THEN RETURN planilla.anular_pago_de_retencion(OLD, NEW, usuario); END IF;
  libres := libres || ARRAY['comprobante_numero', 'comprobante_fecha'];
  IF (to_jsonb(NEW) - libres) <> (to_jsonb(OLD) - libres) THEN
    RAISE EXCEPTION 'pago_no_se_reescribe' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
-- C4: quien pagó algo liberado no anula ese pago. Quién y cuándo anuló los pone la base.
CREATE FUNCTION planilla.anular_pago_de_retencion(antes planilla.pagos_de_retenciones, despues planilla.pagos_de_retenciones, usuario uuid)
RETURNS planilla.pagos_de_retenciones LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  libres text[] := ARRAY['localidad_id', 'grupo_de_pago_id', 'actualizado_en', 'actualizado_por', 'comprobante_numero',
                         'comprobante_fecha', 'estado', 'fecha_de_anulacion', 'motivo_de_anulacion'];
BEGIN
  IF usuario IS NULL THEN RAISE EXCEPTION 'embargo_sin_usuario' USING ERRCODE = 'AR010'; END IF;
  IF (to_jsonb(despues) - libres) <> (to_jsonb(antes) - libres) THEN
    RAISE EXCEPTION 'pago_no_se_reescribe' USING ERRCODE = 'AR010';
  END IF;
  PERFORM planilla.bloquear_retenciones(
    ARRAY(SELECT n.descuento_id FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = antes.id),
    ARRAY(SELECT n.linea_de_recibo_id FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = antes.id));
  IF antes.creado_por = usuario AND EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
       WHERE n.pago_id = antes.id AND n.autorizacion_id IS NOT NULL) THEN
    RAISE EXCEPTION 'anula_otra_persona' USING ERRCODE = 'AR010';
  END IF;
  despues.anulado_por := usuario;
  despues.anulado_en := now();
  RETURN despues;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.anular_pago_de_retencion(planilla.pagos_de_retenciones, planilla.pagos_de_retenciones, uuid) FROM PUBLIC;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_pago_de_retencion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.pagos_de_retenciones
  FOR EACH ROW EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
--> statement-breakpoint
CREATE TRIGGER fijar_autoria_de_embargo BEFORE INSERT ON planilla.renglones_de_pago_de_retencion
  FOR EACH ROW EXECUTE FUNCTION planilla.fijar_autoria_de_embargo();
--> statement-breakpoint
CREATE TRIGGER proteger_pago_de_retencion BEFORE INSERT OR UPDATE ON planilla.pagos_de_retenciones
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_pago_de_retencion();
--> statement-breakpoint
-- Disparador 12b: los renglones entran en la transacción que crea el pago, y de la misma persona.
CREATE FUNCTION planilla.proteger_renglon_de_retencion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM planilla.pagos_de_retenciones g
                  WHERE g.id = NEW.pago_id AND g.empresa_id = NEW.empresa_id AND g.creado_en = now()
                    AND g.creado_por = nullif(current_setting('app.usuario_id', true), '')::uuid AND g.estado = 'vigente') THEN
    RAISE EXCEPTION 'pago_ya_registrado' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_renglon_de_retencion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_renglon_de_retencion BEFORE INSERT ON planilla.renglones_de_pago_de_retencion
  FOR EACH ROW EXECUTE FUNCTION planilla.proteger_renglon_de_retencion();
--> statement-breakpoint
-- Cada renglón es de su línea, descuento, empresa y ubicación; el recibo vale y la planilla está aprobada.
CREATE FUNCTION planilla.revisar_renglones_contra_lineas(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
     WHERE n.pago_id = el_pago.id AND NOT EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l
         JOIN planilla.recibos rc ON rc.id = l.recibo_id AND rc.vigente
         JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
         JOIN planilla.descuentos_programados d ON d.id = l.descuento_programado_id
        WHERE l.id = n.linea_de_recibo_id AND l.empresa_id = n.empresa_id AND d.id = n.descuento_id
          AND l.localidad_id = n.localidad_id AND l.grupo_de_pago_id = n.grupo_de_pago_id
          AND l.beneficiario_acreditado_id IS NOT DISTINCT FROM n.beneficiario_acreditado_id
          AND n.beneficiario_acreditado_id = el_pago.beneficiario_tercero_id
          AND CASE WHEN el_pago.de_embargo
                THEN d.id = el_pago.descuento_id AND d.clase IN ('embargo_alimentos', 'embargo_comun')
                ELSE d.clase IN ('cuota_sindical', 'prestamo_de_tercero', 'otro_voluntario') AND n.en_disputa_al_pagar = 0
                  AND n.autorizacion_id IS NULL END)) THEN
    RAISE EXCEPTION 'renglones_no_concuerdan' USING ERRCODE = 'AR010';
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = el_pago.id
              GROUP BY n.linea_de_recibo_id HAVING count(DISTINCT n.en_disputa_al_pagar) > 1) THEN
    RAISE EXCEPTION 'renglones_no_concuerdan' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.revisar_renglones_contra_lineas(planilla.pagos_de_retenciones) FROM PUBLIC;
--> statement-breakpoint
-- Se paga a quien dice la orden hoy.
CREATE FUNCTION planilla.revisar_entrega_del_pago(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  o planilla.ordenes_de_embargo%ROWTYPE;
BEGIN
  IF NOT el_pago.de_embargo THEN
    IF el_pago.entrega <> 'al_beneficiario' OR el_pago.receptor IS DISTINCT FROM (SELECT left(t.nombre_mostrar, 150)
         FROM terceros.terceros t WHERE t.id = el_pago.beneficiario_tercero_id AND t.cuenta_id = el_pago.cuenta_id) THEN
      RAISE EXCEPTION 'entrega_distinta_de_la_orden' USING ERRCODE = 'AR010';
    END IF;
    RETURN;
  END IF;
  IF planilla.orden_por_error(el_pago.descuento_id) THEN RAISE EXCEPTION 'orden_por_error' USING ERRCODE = 'AR010'; END IF;
  SELECT * INTO o FROM planilla.ordenes_de_embargo x WHERE x.descuento_id = el_pago.descuento_id;
  IF o.por_completar THEN RAISE EXCEPTION 'orden_incompleta' USING ERRCODE = 'AR010'; END IF;
  IF o.entrega_ordenada IS NULL OR o.entrega_ordenada = 'no_lo_dice' THEN
    RAISE EXCEPTION 'entrega_no_lo_dice' USING ERRCODE = 'AR010';
  END IF;
  IF el_pago.entrega IS DISTINCT FROM o.entrega_ordenada OR el_pago.receptor IS DISTINCT FROM o.receptor_ordenado
     OR el_pago.cuenta_de_entrega IS DISTINCT FROM o.cuenta_de_entrega
     OR (o.entrega_ordenada = 'al_beneficiario'
       AND el_pago.receptor IS DISTINCT FROM planilla.nombre_para_entregar(el_pago.descuento_id)) THEN
    RAISE EXCEPTION 'entrega_distinta_de_la_orden' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.revisar_entrega_del_pago(planilla.pagos_de_retenciones) FROM PUBLIC;
--> statement-breakpoint
-- La liberación es de esa línea y sirve; no paga quien la autorizó (C1, C2).
CREATE FUNCTION planilla.revisar_liberaciones_del_pago(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  usada planilla.autorizaciones_de_embargos%ROWTYPE;
BEGIN
  IF EXISTS (SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
      LEFT JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id AND a.tipo = 'liberar'
       AND a.linea_de_recibo_id = n.linea_de_recibo_id AND a.descuento_id = n.descuento_id AND a.empresa_id = n.empresa_id
     WHERE n.pago_id = el_pago.id AND n.autorizacion_id IS NOT NULL
       AND (a.id IS NULL OR NOT planilla.liberacion_sirve(a.id))) THEN
    RAISE EXCEPTION 'liberacion_ya_no_sirve' USING ERRCODE = 'AR010';
  END IF;
  FOR usada IN SELECT x.* FROM planilla.autorizaciones_de_embargos x
     WHERE x.id IN (SELECT n.autorizacion_id FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = el_pago.id)
  LOOP
    IF usada.resuelta_por IS NULL OR usada.resuelta_por = el_pago.creado_por THEN
      RAISE EXCEPTION 'paga_quien_libero' USING ERRCODE = 'AR010';
    END IF;
    IF usada.receptor_fijado_por_visto IS NULL THEN RAISE EXCEPTION 'receptor_sin_autor' USING ERRCODE = 'AR010'; END IF;
    IF usada.receptor_fijado_por_visto = usada.resuelta_por THEN RAISE EXCEPTION 'fijo_el_receptor' USING ERRCODE = 'AR010'; END IF;
  END LOOP;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.revisar_liberaciones_del_pago(planilla.pagos_de_retenciones) FROM PUBLIC;
--> statement-breakpoint
-- §43.16 B: quién paga la parte sin disputa, y la excepción nunca junto a lo liberado.
CREATE FUNCTION planilla.revisar_quien_paga(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  todas uuid[];
  sin_disputa uuid[];
  con_liberados boolean;
  propias text[] := ARRAY[]::text[];
BEGIN
  IF NOT el_pago.de_embargo THEN
    IF el_pago.separacion <> 'cumplida' OR el_pago.coincidencias <> ARRAY[]::text[] THEN
      RAISE EXCEPTION 'separacion_no_corresponde' USING ERRCODE = 'AR010';
    END IF;
    RETURN;
  END IF;
  SELECT coalesce(array_agg(n.linea_de_recibo_id), ARRAY[]::uuid[]),
         coalesce(array_agg(n.linea_de_recibo_id) FILTER (WHERE n.autorizacion_id IS NULL), ARRAY[]::uuid[]),
         count(n.autorizacion_id) > 0
    INTO todas, sin_disputa, con_liberados
    FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = el_pago.id;
  IF el_pago.coincidencias IS DISTINCT FROM planilla.coincidencias_al_pagar(el_pago.descuento_id, todas) THEN
    RAISE EXCEPTION 'separacion_no_corresponde' USING ERRCODE = 'AR010';
  END IF;
  IF cardinality(sin_disputa) > 0 THEN
    propias := planilla.coincidencias_al_pagar(el_pago.descuento_id, sin_disputa);
    IF 'autorizo_el_cambio' = ANY (propias) THEN RAISE EXCEPTION 'paga_otra_persona' USING ERRCODE = 'AR010'; END IF;
    IF cardinality(propias) > 0 AND el_pago.separacion <> 'excepcion' THEN
      RAISE EXCEPTION 'paga_otra_persona' USING ERRCODE = 'AR010';
    END IF;
  END IF;
  IF el_pago.separacion = 'excepcion' THEN
    IF con_liberados THEN RAISE EXCEPTION 'excepcion_aparte' USING ERRCODE = 'AR010'; END IF;
    IF cardinality(propias) = 0 THEN RAISE EXCEPTION 'separacion_no_corresponde' USING ERRCODE = 'AR010'; END IF;
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.revisar_quien_paga(planilla.pagos_de_retenciones) FROM PUBLIC;
--> statement-breakpoint
-- §43.16 B: cuánto se paga de cada línea; cada regla, solo para la clase de renglón que entra (C3).
CREATE FUNCTION planilla.revisar_cuanto_se_paga(el_pago planilla.pagos_de_retenciones)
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
     WHERE n.linea_de_recibo_id = r.linea_id;
    IF r.entra_libre AND libre > r.linea - r.disputa THEN RAISE EXCEPTION 'pago_excede_lo_libre' USING ERRCODE = 'AR010'; END IF;
    IF r.entra_liberado AND liberado > r.disputa THEN RAISE EXCEPTION 'ya_no_esta_en_disputa' USING ERRCODE = 'AR010'; END IF;
    IF libre + liberado > r.linea THEN RAISE EXCEPTION 'pago_excede_la_linea' USING ERRCODE = 'AR010'; END IF;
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
REVOKE EXECUTE ON FUNCTION planilla.revisar_cuanto_se_paga(planilla.pagos_de_retenciones) FROM PUBLIC;
--> statement-breakpoint
-- Lo que detiene a toda la orden (H9) y lo que ya se devolvió.
CREATE FUNCTION planilla.revisar_frenos_del_pago(el_pago planilla.pagos_de_retenciones)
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
  -- H5 al revés: si ya se devolvió, no se paga. Solo cuentan las líneas que ninguna otra orden alcanza.
  IF planilla.devolvible_de_embargo(el_pago.descuento_id, NULL) < 0 AND EXISTS (
       SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
        WHERE n.pago_id = el_pago.id AND NOT planilla.hubo_otro_embargo(n.linea_de_recibo_id)
          AND NOT planilla.linea_tras_el_cese(n.linea_de_recibo_id)) THEN
    RAISE EXCEPTION 'pago_de_lo_devuelto' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.revisar_frenos_del_pago(planilla.pagos_de_retenciones) FROM PUBLIC;
--> statement-breakpoint
-- Ni futura, ni anterior a lo que paga, ni una que deje la cuenta deudora algún día (A1).
CREATE FUNCTION planilla.revisar_fechas_del_pago(el_pago planilla.pagos_de_retenciones)
RETURNS void LANGUAGE plpgsql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF el_pago.fecha > (now() AT TIME ZONE 'America/Guatemala')::date OR EXISTS (
    SELECT 1 FROM planilla.renglones_de_pago_de_retencion n
      JOIN planilla.lineas_de_recibo l ON l.id = n.linea_de_recibo_id
      JOIN planilla.recibos rc ON rc.id = l.recibo_id
      JOIN planilla.planillas p ON p.id = rc.planilla_id
      LEFT JOIN planilla.autorizaciones_de_embargos a ON a.id = n.autorizacion_id
     WHERE n.pago_id = el_pago.id AND (el_pago.fecha < p.fecha_de_devengo OR el_pago.fecha < p.fecha_de_pago
       OR el_pago.fecha < (a.resuelta_en AT TIME ZONE 'America/Guatemala')::date
       OR el_pago.fecha < (SELECT max(g.fecha_de_anulacion) FROM planilla.renglones_de_pago_de_retencion x
             JOIN planilla.pagos_de_retenciones g ON g.id = x.pago_id WHERE x.linea_de_recibo_id = l.id)
       OR el_pago.fecha < (SELECT max(b.fecha_de_anulacion) FROM planilla.abonos_y_reintegros b
             WHERE b.descuento_id = n.descuento_id AND b.tipo = 'reintegro' AND b.estado = 'anulado'
               AND NOT b.forma = 'por_banco'))
  ) OR EXISTS (
    -- El saldo se mide una vez por descuento, no por renglón (`OFFSET 0`: que no baje la medición al recorrido).
    SELECT 1 FROM (SELECT DISTINCT n.descuento_id FROM planilla.renglones_de_pago_de_retencion n
                    WHERE n.pago_id = el_pago.id OFFSET 0) d
     WHERE planilla.menor_sin_entregar_desde(d.descuento_id, el_pago.fecha) < 0
  ) THEN
    RAISE EXCEPTION 'pago_con_fecha_invalida' USING ERRCODE = 'AR010';
  END IF;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.revisar_fechas_del_pago(planilla.pagos_de_retenciones) FROM PUBLIC;
--> statement-breakpoint
-- Disparadores 6 y 7, por instrucción: todos los renglones de un pago entran juntos y se miden una sola vez, bajo el
-- candado (H11).
CREATE FUNCTION planilla.verificar_renglones_de_retencion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  g planilla.pagos_de_retenciones%ROWTYPE;
BEGIN
  FOR g IN SELECT x.* FROM planilla.pagos_de_retenciones x WHERE x.id IN (SELECT n.pago_id FROM nuevos n) LOOP
    PERFORM planilla.bloquear_retenciones(
      ARRAY(SELECT n.descuento_id FROM nuevos n WHERE n.pago_id = g.id),
      ARRAY(SELECT n.linea_de_recibo_id FROM nuevos n WHERE n.pago_id = g.id));
    PERFORM 1 FROM planilla.autorizaciones_de_embargos a
     WHERE a.id IN (SELECT n.autorizacion_id FROM nuevos n WHERE n.pago_id = g.id) ORDER BY a.id FOR UPDATE;
    IF (SELECT count(*) FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = g.id)
         <> (SELECT count(*) FROM nuevos n WHERE n.pago_id = g.id)
       OR (SELECT sum(n.monto) FROM nuevos n WHERE n.pago_id = g.id) <> g.monto THEN
      RAISE EXCEPTION 'renglones_no_concuerdan' USING ERRCODE = 'AR010';
    END IF;
    PERFORM planilla.revisar_renglones_contra_lineas(g);
    PERFORM planilla.revisar_entrega_del_pago(g);
    PERFORM planilla.revisar_liberaciones_del_pago(g);
    PERFORM planilla.revisar_quien_paga(g);
    PERFORM planilla.revisar_cuanto_se_paga(g);
    PERFORM planilla.revisar_frenos_del_pago(g);
    PERFORM planilla.revisar_fechas_del_pago(g);
  END LOOP;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_renglones_de_retencion() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER verificar_renglones_de_retencion AFTER INSERT ON planilla.renglones_de_pago_de_retencion
  REFERENCING NEW TABLE AS nuevos FOR EACH STATEMENT EXECUTE FUNCTION planilla.verificar_renglones_de_retencion();
--> statement-breakpoint
CREATE FUNCTION planilla.verificar_pago_con_renglones()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF (SELECT sum(n.monto) FROM planilla.renglones_de_pago_de_retencion n WHERE n.pago_id = NEW.id)
       IS DISTINCT FROM NEW.monto THEN
    RAISE EXCEPTION 'renglones_no_concuerdan' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_pago_con_renglones() FROM PUBLIC;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_pago_con_renglones AFTER INSERT ON planilla.pagos_de_retenciones
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION planilla.verificar_pago_con_renglones();
--> statement-breakpoint
-- Disparador 9: con pagos vigentes o liberaciones pendientes o autorizadas no se anula la planilla. El rechazo es neutro.
CREATE FUNCTION planilla.proteger_planilla_con_retenciones()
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
      WHERE a.linea_de_recibo_id = ANY (lineas) AND a.tipo = 'liberar' AND a.estado IN ('solicitada', 'autorizada')) THEN
    RAISE EXCEPTION 'planilla_con_descuentos_por_revisar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_planilla_con_retenciones() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER proteger_planilla_con_retenciones BEFORE UPDATE OF estado ON planilla.planillas
  FOR EACH ROW WHEN (OLD.estado IS DISTINCT FROM 'anulada' AND NEW.estado = 'anulada')
  EXECUTE FUNCTION planilla.proteger_planilla_con_retenciones();
--> statement-breakpoint
-- Disparador 9 b (A2): aprobar o anular no deja deudora la cuenta de ningún tercero. Al aprobar solo se mide lo que la
-- planilla reintegra: ninguna otra se detiene.
CREATE FUNCTION planilla.verificar_fechas_de_retenciones()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  dia date := CASE WHEN NEW.estado = 'anulada' THEN NEW.fecha_de_anulacion ELSE NEW.fecha_de_devengo END;
  ordenes uuid[] := ARRAY(SELECT t.descuento_id FROM planilla.descuentos_de_terceros_de(NEW.id) t
                           WHERE NEW.estado = 'anulada' OR t.con_reintegro);
BEGIN
  IF cardinality(ordenes) = 0 THEN RETURN NULL; END IF;
  PERFORM planilla.bloquear_retenciones(ordenes, ARRAY[]::uuid[]);
  IF EXISTS (SELECT 1 FROM unnest(ordenes) o WHERE planilla.menor_sin_entregar_desde(o, dia) < 0) THEN
    RAISE EXCEPTION 'planilla_con_descuentos_por_revisar' USING ERRCODE = 'AR010';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.verificar_fechas_de_retenciones() FROM PUBLIC;
--> statement-breakpoint
CREATE TRIGGER verificar_fechas_de_retenciones AFTER UPDATE OF estado ON planilla.planillas
  FOR EACH ROW WHEN ((OLD.estado IS DISTINCT FROM 'anulada' AND NEW.estado = 'anulada')
    OR (OLD.estado NOT IN ('aprobada', 'pagada') AND NEW.estado = 'aprobada'))
  EXECUTE FUNCTION planilla.verificar_fechas_de_retenciones();
--> statement-breakpoint
-- H10, R5: quién autorizó la entrega que rige en las órdenes que ya existen: la última `cambiar_entrega` autorizada que
-- pidió quien figura como el que la fijó y cuyo dato nuevo es el de hoy.
CREATE FUNCTION planilla.rellenar_quien_autorizo_la_entrega()
RETURNS void LANGUAGE sql VOLATILE SET search_path = pg_catalog, planilla, pg_temp
AS $$
  UPDATE planilla.ordenes_de_embargo o SET receptor_autorizado_por = (
    SELECT a.resuelta_por FROM planilla.autorizaciones_de_embargos a
     WHERE a.descuento_id = o.descuento_id AND a.tipo = 'cambiar_entrega' AND a.estado = 'autorizada'
       AND a.creado_por = o.receptor_fijado_por
       AND NOT EXISTS (SELECT 1 FROM jsonb_each(a.cambio -> 'nuevo') n
             WHERE NOT planilla.mismo_valor(to_jsonb(o) -> n.key, n.value))
     ORDER BY a.resuelta_en DESC LIMIT 1);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.rellenar_quien_autorizo_la_entrega() FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE planilla.ordenes_de_embargo DISABLE TRIGGER proteger_entrega_ordenada;
--> statement-breakpoint
SELECT planilla.rellenar_quien_autorizo_la_entrega();
--> statement-breakpoint
SET CONSTRAINTS ALL IMMEDIATE;
--> statement-breakpoint
ALTER TABLE planilla.ordenes_de_embargo ENABLE TRIGGER proteger_entrega_ordenada;
--> statement-breakpoint
-- B3: retirar no baja el piso de lo que se calculó mientras la solicitud estaba pedida; rechazarla, sí. ¿Hay algo así?
CREATE FUNCTION planilla.frenado_mientras_estaba_pedida(la_autorizacion uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.autorizaciones_de_embargos a
      JOIN planilla.descuentos_programados d ON d.id = a.descuento_id
      JOIN planilla.descuentos_programados o ON o.trabajador_id = d.trabajador_id AND o.empresa_id = d.empresa_id
       AND o.clase IN ('embargo_alimentos', 'embargo_comun')
      JOIN planilla.lineas_de_recibo l ON l.descuento_programado_id = o.id
     WHERE a.id = la_autorizacion AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND l.creado_en > a.creado_en AND l.monto_en_disputa > 0);
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.frenado_mientras_estaba_pedida(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.frenado_mientras_estaba_pedida(uuid) TO arrancar_app;
