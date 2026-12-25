-- PL-11a (diseno-dia-de-la-cuadrilla.md §13): el reparto necesita saber qué renglón es cada uno, para cargar a su labor la
-- extra que nació de él, y si la persona tenía sueldo ese día. Cambian las columnas que devuelve: se vuelve a crear.
DROP FUNCTION planilla.trabajo_para_repartir(uuid[], date, date, uuid[]);--> statement-breakpoint

CREATE FUNCTION planilla.trabajo_para_repartir(trabajadores uuid[], desde date, hasta date, pedidas uuid[])
RETURNS TABLE (trabajador_id uuid, asistencia_id uuid, renglon_id uuid, novedad_id uuid, forma text, parte numeric,
               cuenta numeric, con_sueldo boolean, tarjeta_id uuid, orden smallint, fecha date, localidad_id uuid,
               destino_de_la_labor text, en_siembra boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT g.trabajador_id, g.asistencia_id, g.id, g.novedad_id, g.forma, g.parte,
         CASE WHEN a.causa_del_dia_incompleto IN ('lluvia', 'empresa') THEN 1 ELSE a.parte END,
         a.con_sueldo, t.id, t.orden, d.fecha, d.localidad_id, l.destino_del_costo, t.modulo_de_rubro IS NOT NULL
    FROM planilla.renglones_del_dia g
    JOIN planilla.asistencias_del_dia a ON a.id = g.asistencia_id
    JOIN planilla.tarjetas_del_dia t ON t.id = g.tarjeta_id
    JOIN planilla.dias_de_cuadrilla d ON d.id = g.dia_id
    JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
    JOIN planilla.labores l ON l.id = f.labor_id
   WHERE g.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND g.vigente AND g.trabajador_id = ANY (trabajadores)
     AND (d.fecha BETWEEN desde AND hasta
          OR g.asistencia_id IN (SELECT n.asistencia_del_dia_id FROM planilla.novedades n WHERE n.id = ANY (pedidas)));
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.trabajo_para_repartir(uuid[], date, date, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.trabajo_para_repartir(uuid[], date, date, uuid[]) TO arrancar_app;
