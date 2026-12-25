-- PL-11c, el resto (diseno-dia-de-la-cuadrilla.md §13 punto 5 y §19.23): el aviso de fin de mes cuenta todas las labores sin
-- planilla aprobada, también las que no son de una siembra (con Cultivos apagado, todas). Quien pide el estimado de las
-- siembras sigue igual: `solo_siembras` es verdadero por omisión.

DROP FUNCTION planilla.costo_estimado_de_labores(uuid, date, date);--> statement-breakpoint
CREATE FUNCTION planilla.costo_estimado_de_labores(
  localidad uuid, desde date, hasta date, solo_siembras boolean DEFAULT true
)
RETURNS TABLE (
  labor_del_dia_id uuid, fecha date, con_sueldo boolean, cotiza boolean, salarial numeric, aparte numeric, partes numeric,
  pendientes integer, incompletos integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pedida AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS empresa_id
     WHERE 'empresas.localidades' = ANY (string_to_array(current_setting('app.alcance_total', true), ','))
        OR EXISTS (
          SELECT 1 FROM empresas.accesos_a_localidades x
           WHERE x.localidad_id = localidad
             AND x.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
             AND x.usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid
        )
  )
  , del_dia AS (
    SELECT t.id AS tarjeta_id, d.fecha, a.con_sueldo, w.afiliado_igss, a.id AS asistencia_id, r.parte,
           r.importe_estimado, r.complemento_estimado, r.pago_aparte_estimado,
           -- Falta por pagar mientras su novedad no esté en una planilla aprobada. Sin novedad: con sueldo, mientras no
           -- haya recibo aprobado que cubra la fecha; en asueto o descanso, mientras no lo esté lo pagado aparte.
           NOT CASE
             WHEN r.novedad_id IS NOT NULL THEN EXISTS (
               SELECT 1 FROM planilla.novedades n JOIN planilla.planillas q ON q.id = n.planilla_id
                WHERE n.id = r.novedad_id AND q.estado IN ('aprobada', 'pagada'))
             WHEN a.con_sueldo THEN EXISTS (
               SELECT 1 FROM planilla.recibos c JOIN planilla.planillas q ON q.id = c.planilla_id
                WHERE c.trabajador_id = r.trabajador_id AND c.empresa_id = d.empresa_id AND c.vigente
                  AND q.estado IN ('aprobada', 'pagada') AND q.tipo IN ('ordinaria', 'finiquito')
                  AND d.fecha BETWEEN q.desde AND q.hasta)
             ELSE planilla.aparte_ya_pagado(a.id)
           END AS pendiente
      FROM pedida p
      JOIN planilla.dias_de_cuadrilla d ON d.empresa_id = p.empresa_id
      JOIN planilla.tarjetas_del_dia t ON t.dia_id = d.id
      JOIN planilla.renglones_del_dia r ON r.tarjeta_id = t.id
      JOIN planilla.asistencias_del_dia a ON a.id = r.asistencia_id
      JOIN planilla.trabajadores w ON w.id = r.trabajador_id
     WHERE d.localidad_id = localidad AND d.fecha BETWEEN costo_estimado_de_labores.desde AND costo_estimado_de_labores.hasta AND d.estado = 'vigente'
       AND t.vigente AND (NOT solo_siembras OR t.modulo_de_rubro = 'cultivos') AND r.vigente AND a.vigente
  ), renglones AS (
    SELECT x.*, x.pago_aparte_estimado IS NOT NULL AND NOT planilla.aparte_ya_pagado(x.asistencia_id) AS aparte_pendiente
      FROM del_dia x
  )
  SELECT r.tarjeta_id, r.fecha, r.con_sueldo, r.afiliado_igss,
         coalesce(sum(r.importe_estimado + coalesce(r.complemento_estimado, 0)) FILTER (WHERE r.pendiente), 0),
         coalesce(sum(r.pago_aparte_estimado) FILTER (WHERE r.aparte_pendiente), 0),
         coalesce(sum(r.parte) FILTER (WHERE r.pendiente AND r.importe_estimado IS NOT NULL), 0),
         count(*)::integer,
         -- Lo de un asueto o descanso no está incompleto: lo revisa la oficina y, si se pagó aparte, va en `aparte`.
         (count(*) FILTER (WHERE r.pendiente AND r.importe_estimado IS NULL AND NOT EXISTS (
            SELECT 1 FROM planilla.revisiones_del_dia v
             WHERE v.asistencia_id = r.asistencia_id AND v.vigente AND v.causa = 'descanso_o_asueto')))::integer
    FROM renglones r
   WHERE r.pendiente OR r.aparte_pendiente
   GROUP BY r.tarjeta_id, r.fecha, r.con_sueldo, r.afiliado_igss;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.costo_estimado_de_labores(uuid, date, date, boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.costo_estimado_de_labores(uuid, date, date, boolean) TO arrancar_app;
