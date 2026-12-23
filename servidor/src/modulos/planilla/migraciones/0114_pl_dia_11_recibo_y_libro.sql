-- PL-DIA-11 (diseno-dia-de-la-cuadrilla.md §12.1): lo que el recibo y el libro de salarios necesitan de los días de
-- cuadrilla aunque quien imprime no vea la finca donde se trabajó. Ninguna devuelve dinero.

-- La fecha, las labores y el corte del día de las novedades que un recibo paga. Las labores salen de los renglones que la
-- novedad paga; una pagada aparte por la oficina no es de ninguna.
CREATE FUNCTION planilla.detalle_de_las_novedades(pedidas uuid[])
RETURNS TABLE (novedad_id uuid, fecha date, clase text, labores text[], unidad text, causa text, parte numeric,
               pagada_aparte boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT n.id, n.fecha, n.clase, coalesce(r.labores, '{}'), r.unidad, a.causa_del_dia_incompleto, a.parte,
         EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v
                  WHERE v.novedad_id = n.id AND v.vigente AND v.atencion = 'pagada_aparte')
    FROM planilla.novedades n
    LEFT JOIN planilla.asistencias_del_dia a ON a.id = n.asistencia_del_dia_id
    LEFT JOIN LATERAL (
      SELECT pg_catalog.array_agg(t.descripcion ORDER BY t.orden, t.descripcion) AS labores,
             pg_catalog.max(g.unidad) AS unidad
        FROM planilla.renglones_del_dia g
        JOIN planilla.tarjetas_del_dia t ON t.id = g.tarjeta_id
       WHERE g.asistencia_id = n.asistencia_del_dia_id AND g.vigente
         AND (g.novedad_id = n.id OR g.id = n.documento_de_origen_id)
    ) r ON true
   WHERE n.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND n.id = ANY (pedidas);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.detalle_de_las_novedades(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.detalle_de_las_novedades(uuid[]) TO arrancar_app;--> statement-breakpoint

-- De los días de cuadrilla que un recibo contó: cuántos contó (entero si la lluvia o la empresa lo cortaron), cuántos se
-- trabajaron según sus partes, y si hay tareas anotadas fuera de la pantalla, cuyas horas no se saben. Un día que ya
-- tomó una planilla aprobada anterior no se cuenta otra vez.
CREATE FUNCTION planilla.tiempo_trabajado_del_recibo(recibo uuid)
RETURNS TABLE (contados numeric, trabajados numeric, unidades_sin_horas boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH pedido AS (
    SELECT c.planilla_id, c.trabajador_id, p.creado_en
      FROM planilla.recibos c
      JOIN planilla.planillas p ON p.id = c.planilla_id
     WHERE c.id = recibo AND c.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
  ),
  suyas AS (
    SELECT n.clase, n.asistencia_del_dia_id
      FROM pedido
      JOIN planilla.novedades n ON n.planilla_id = pedido.planilla_id AND n.trabajador_id = pedido.trabajador_id
     WHERE n.estado = 'vigente' AND n.clase IN ('dias', 'unidades', 'horas_ordinarias')
  ),
  por_fecha AS (
    SELECT d.fecha, least(1, pg_catalog.sum(a.parte)) AS trabajada,
           pg_catalog.bool_or(a.causa_del_dia_incompleto IN ('lluvia', 'empresa')) AS cortada
      FROM pedido
      JOIN planilla.asistencias_del_dia a ON a.id IN (SELECT asistencia_del_dia_id FROM suyas)
      JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
     WHERE a.vigente
       AND NOT EXISTS (
         SELECT 1 FROM planilla.novedades o
           JOIN planilla.planillas q ON q.id = o.planilla_id
          WHERE o.asistencia_del_dia_id = a.id AND o.estado = 'vigente'
            AND o.clase IN ('dias', 'unidades', 'horas_ordinarias') AND q.id <> pedido.planilla_id
            AND q.estado IN ('aprobada', 'pagada') AND q.creado_en < pedido.creado_en)
     GROUP BY d.fecha
  )
  SELECT coalesce(pg_catalog.sum(CASE WHEN cortada THEN 1 ELSE trabajada END), 0), coalesce(pg_catalog.sum(trabajada), 0),
         EXISTS (SELECT 1 FROM suyas WHERE clase = 'unidades' AND asistencia_del_dia_id IS NULL)
    FROM por_fecha;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.tiempo_trabajado_del_recibo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.tiempo_trabajado_del_recibo(uuid) TO arrancar_app;
