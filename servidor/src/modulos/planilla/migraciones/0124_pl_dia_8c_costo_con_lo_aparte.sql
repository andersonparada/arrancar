-- PL-DIA-8c: el costo estimado devuelve aparte lo que la oficina pagó con un monto, que no lleva séptimo
-- (`diseno-dia-de-la-cuadrilla.md` §10.4 y §19.12). Cambia lo que devuelve la función: se borra y se crea de nuevo.
DROP FUNCTION planilla.costo_estimado_de_labores(uuid, date, date);--> statement-breakpoint
CREATE FUNCTION planilla.costo_estimado_de_labores(localidad uuid, desde date, hasta date)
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
  SELECT t.id, d.fecha, a.con_sueldo, w.afiliado_igss,
         coalesce(sum(r.importe_estimado + coalesce(r.complemento_estimado, 0)), 0),
         coalesce(sum(r.pago_aparte_estimado), 0),
         coalesce(sum(r.parte) FILTER (WHERE r.importe_estimado IS NOT NULL), 0),
         count(*)::integer,
         -- Lo de un asueto o descanso no está incompleto: lo revisa la oficina y, si se pagó aparte, va en `aparte`.
         (count(*) FILTER (WHERE r.importe_estimado IS NULL AND NOT EXISTS (
            SELECT 1 FROM planilla.revisiones_del_dia v
             WHERE v.asistencia_id = a.id AND v.vigente AND v.causa = 'descanso_o_asueto')))::integer
    FROM pedida p
    JOIN planilla.dias_de_cuadrilla d ON d.empresa_id = p.empresa_id
    JOIN planilla.tarjetas_del_dia t ON t.dia_id = d.id
    JOIN planilla.renglones_del_dia r ON r.tarjeta_id = t.id
    JOIN planilla.asistencias_del_dia a ON a.id = r.asistencia_id
    JOIN planilla.trabajadores w ON w.id = r.trabajador_id
   WHERE d.localidad_id = localidad AND d.fecha BETWEEN desde AND hasta AND d.estado = 'vigente'
     AND t.vigente AND t.modulo_de_rubro = 'cultivos' AND r.vigente AND a.vigente
   GROUP BY t.id, d.fecha, a.con_sueldo, w.afiliado_igss;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.costo_estimado_de_labores(uuid, date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.costo_estimado_de_labores(uuid, date, date) TO arrancar_app;

