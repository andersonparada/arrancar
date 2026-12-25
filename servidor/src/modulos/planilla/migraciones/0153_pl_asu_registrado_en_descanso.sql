-- PL-ASU: las horas con recargo del descanso o asueto cuentan para la jornada total máxima y no conviven con un día común;
-- la función las devuelve aparte. Cambia lo que devuelve, así que se borra y se vuelve a crear.
DROP FUNCTION planilla.registrado_en_la_fecha(uuid[], date, uuid, uuid);--> statement-breakpoint
CREATE FUNCTION planilla.registrado_en_la_fecha(trabajadores uuid[], dia date, sin_jornada uuid, sin_dia uuid)
RETURNS TABLE (trabajador_id uuid, dias numeric, horas_extra numeric, horas_en_descanso numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pedida AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS empresa_id),
  del_dia AS (
    SELECT a.id, a.trabajador_id, a.parte, a.dia_id
      FROM planilla.asistencias_del_dia a
      JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
     WHERE d.empresa_id = (SELECT empresa_id FROM pedida) AND d.fecha = dia AND d.estado = 'vigente'
       AND a.vigente AND a.trabajador_id = ANY (trabajadores)
  )
  SELECT registros.trabajador_id, sum(registros.dias), sum(registros.horas_extra), sum(registros.horas_en_descanso)
    FROM (
      SELECT n.trabajador_id,
             CASE WHEN n.clase = 'dias' AND n.origen <> 'dia_de_cuadrilla' THEN n.cantidad ELSE 0 END AS dias,
             CASE WHEN n.clase = 'horas' THEN n.cantidad ELSE 0 END AS horas_extra,
             CASE WHEN n.clase = 'horas_en_descanso_o_asueto' THEN n.cantidad ELSE 0 END AS horas_en_descanso
        FROM planilla.novedades n
       WHERE n.empresa_id = (SELECT empresa_id FROM pedida)
         AND n.trabajador_id = ANY (trabajadores)
         AND n.fecha = dia AND n.estado = 'vigente' AND n.clase IN ('dias', 'horas', 'horas_en_descanso_o_asueto')
         -- Al corregir un día, sus propias horas extra no se cuentan contra él.
         AND (sin_dia IS NULL OR n.asistencia_del_dia_id IS NULL
              OR NOT EXISTS (SELECT 1 FROM planilla.asistencias_del_dia z
                              WHERE z.id = n.asistencia_del_dia_id AND z.dia_id = sin_dia))
         AND (sin_jornada IS NULL OR n.documento_de_origen_id IS DISTINCT FROM sin_jornada)
         AND (sin_dia IS NULL OR n.asistencia_del_dia_id IS NULL
              OR n.asistencia_del_dia_id NOT IN (SELECT a.id FROM del_dia a WHERE a.dia_id = sin_dia))
      UNION ALL
      SELECT a.trabajador_id, a.jornales, 0, 0
        FROM planilla.asistentes_de_jornada a
        JOIN planilla.jornadas_de_cuadrilla j ON j.id = a.jornada_id
       WHERE j.empresa_id = (SELECT empresa_id FROM pedida)
         AND a.trabajador_id = ANY (trabajadores)
         AND j.fecha = dia AND a.vigente AND a.se_paga_por IN ('tarea', 'sueldo')
         AND (sin_jornada IS NULL OR a.jornada_id IS DISTINCT FROM sin_jornada)
      UNION ALL
      SELECT a.trabajador_id,
             greatest(a.parte, coalesce((SELECT sum(n.cantidad) FROM planilla.novedades n
                                          WHERE n.asistencia_del_dia_id = a.id AND n.estado = 'vigente'
                                            AND n.clase = 'dias'), 0)),
             0,
             0
        FROM del_dia a
       WHERE sin_dia IS NULL OR a.dia_id IS DISTINCT FROM sin_dia
    ) registros
   GROUP BY registros.trabajador_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.registrado_en_la_fecha(uuid[], date, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.registrado_en_la_fecha(uuid[], date, uuid, uuid) TO arrancar_app;
