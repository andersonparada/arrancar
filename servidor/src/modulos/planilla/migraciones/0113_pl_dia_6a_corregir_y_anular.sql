-- PL-DIA-6a: corregir y anular un día (`diseno-dia-de-la-cuadrilla.md` §8.2 y §8.3). Los permisos de ejecución de la función
-- que se vuelve a escribir no cambian.
CREATE OR REPLACE FUNCTION planilla.registrado_en_la_fecha(trabajadores uuid[], dia date, sin_jornada uuid, sin_dia uuid)
RETURNS TABLE (trabajador_id uuid, dias numeric, horas_extra numeric)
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
  SELECT registros.trabajador_id, sum(registros.dias), sum(registros.horas_extra)
    FROM (
      SELECT n.trabajador_id,
             CASE WHEN n.clase = 'dias' AND n.origen <> 'dia_de_cuadrilla' THEN n.cantidad ELSE 0 END AS dias,
             CASE WHEN n.clase = 'horas' THEN n.cantidad ELSE 0 END AS horas_extra
        FROM planilla.novedades n
       WHERE n.empresa_id = (SELECT empresa_id FROM pedida)
         AND n.trabajador_id = ANY (trabajadores)
         AND n.fecha = dia AND n.estado = 'vigente' AND n.clase IN ('dias', 'horas')
         -- Al corregir un día, sus propias horas extra no se cuentan contra él.
         AND (sin_dia IS NULL OR n.asistencia_del_dia_id IS NULL
              OR NOT EXISTS (SELECT 1 FROM planilla.asistencias_del_dia z
                              WHERE z.id = n.asistencia_del_dia_id AND z.dia_id = sin_dia))
         AND (sin_jornada IS NULL OR n.documento_de_origen_id IS DISTINCT FROM sin_jornada)
         AND (sin_dia IS NULL OR n.asistencia_del_dia_id IS NULL
              OR n.asistencia_del_dia_id NOT IN (SELECT a.id FROM del_dia a WHERE a.dia_id = sin_dia))
      UNION ALL
      SELECT a.trabajador_id, a.jornales, 0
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
             0
        FROM del_dia a
       WHERE sin_dia IS NULL OR a.dia_id IS DISTINCT FROM sin_dia
    ) registros
   GROUP BY registros.trabajador_id;
$$;--> statement-breakpoint

-- Lo que paga o sostiene cada persona de un día, lo vea o no quien corrige: sus novedades vigentes y la que ya existía con
-- la que la oficina atendió una revisión. `del_dia`: nació del día y se anula con él.
CREATE FUNCTION planilla.pagos_del_dia(dia uuid)
RETURNS TABLE (asistencia_id uuid, novedad_id uuid, del_dia boolean, estado text, desde date, hasta date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT a.id, a.empresa_id FROM planilla.asistencias_del_dia a
     WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND a.dia_id = dia AND a.vigente
  ),
  pagos AS (
    SELECT s.id AS asistencia_id, n.id AS novedad_id, true AS del_dia, n.planilla_id
      FROM suyas s
      JOIN planilla.novedades n ON n.empresa_id = s.empresa_id AND n.asistencia_del_dia_id = s.id AND n.estado = 'vigente'
    UNION ALL
    SELECT s.id, n.id, n.documento_de_origen_id IS NOT DISTINCT FROM v.id, n.planilla_id
      FROM suyas s
      JOIN planilla.revisiones_del_dia v ON v.asistencia_id = s.id AND v.vigente
      JOIN planilla.novedades n ON n.id = v.novedad_id AND n.estado = 'vigente'
     WHERE n.asistencia_del_dia_id IS DISTINCT FROM s.id
  )
  SELECT x.asistencia_id, x.novedad_id, x.del_dia, p.estado, p.desde, p.hasta
    FROM pagos x
    LEFT JOIN planilla.planillas p ON p.id = x.planilla_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.pagos_del_dia(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.pagos_del_dia(uuid) TO arrancar_app;--> statement-breakpoint

-- Quiénes tienen ya un finiquito aprobado de la relación que cubre esa fecha: lo que se les anote no entra en él.
CREATE FUNCTION planilla.con_finiquito_aprobado(trabajadores uuid[], dia date)
RETURNS TABLE (trabajador_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT DISTINCT r.trabajador_id
    FROM planilla.relaciones_laborales r
    JOIN planilla.recibos rc ON rc.relacion_id = r.id AND rc.vigente AND rc.tipo_de_planilla = 'finiquito'
    JOIN planilla.planillas p ON p.id = rc.planilla_id AND p.estado IN ('aprobada', 'pagada')
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND r.trabajador_id = ANY (trabajadores)
     AND r.fecha_de_inicio <= dia AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= dia);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.con_finiquito_aprobado(uuid[], date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.con_finiquito_aprobado(uuid[], date) TO arrancar_app;
