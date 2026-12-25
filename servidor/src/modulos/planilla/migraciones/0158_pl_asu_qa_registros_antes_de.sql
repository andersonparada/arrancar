-- PL-ASU-QA: `registros_antes_de` cuenta cada día una sola vez (una novedad y su asistencia de cuadrilla son el mismo) y
-- mide el anticipo por lo primero que pasó: la entrega o el inicio del descuento.
CREATE OR REPLACE FUNCTION planilla.registros_antes_de(relacion uuid, fecha date)
RETURNS TABLE (total integer, ultima date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH r AS (
    SELECT rl.trabajador_id, rl.fecha_de_inicio AS desde FROM planilla.relaciones_laborales rl
     WHERE rl.id = relacion AND rl.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), dias(dia) AS (
    SELECT n.fecha FROM planilla.novedades n, r
     WHERE n.trabajador_id = r.trabajador_id AND n.estado = 'vigente' AND n.fecha >= r.desde AND n.fecha < registros_antes_de.fecha
    UNION ALL
    SELECT j.fecha FROM planilla.asistentes_de_jornada a JOIN planilla.jornadas_de_cuadrilla j ON j.id = a.jornada_id, r
     WHERE a.trabajador_id = r.trabajador_id AND a.vigente AND j.estado = 'vigente'
       AND j.fecha >= r.desde AND j.fecha < registros_antes_de.fecha
    UNION ALL
    SELECT d.fecha FROM planilla.asistencias_del_dia a JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id, r
     WHERE a.trabajador_id = r.trabajador_id AND a.vigente AND d.estado = 'vigente'
       AND d.fecha >= r.desde AND d.fecha < registros_antes_de.fecha
    UNION ALL
    SELECT p.fecha_de_aviso FROM planilla.protecciones_de_maternidad p, r
     WHERE p.trabajador_id = r.trabajador_id AND p.anulada_en IS NULL
       AND p.fecha_de_aviso >= r.desde AND p.fecha_de_aviso < registros_antes_de.fecha
    UNION ALL
    SELECT least(dp.fecha_de_pago, dp.fecha_de_inicio) FROM planilla.descuentos_programados dp, r
     WHERE dp.trabajador_id = r.trabajador_id AND dp.clase = 'anticipo' AND dp.estado <> 'anulado'
       AND least(dp.fecha_de_pago, dp.fecha_de_inicio) >= r.desde
       AND least(dp.fecha_de_pago, dp.fecha_de_inicio) < registros_antes_de.fecha
  )
  SELECT count(DISTINCT dia)::integer, max(dia) FROM dias;
$$;
