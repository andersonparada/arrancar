-- PL-DIA-5b, hallazgos de la revisión: el finiquito tampoco se calcula ni se aprueba con días pendientes o por revisar, y
-- quien anota un día es interviniente sin localidad (con la del día, quien no ve esa finca no podía calcular ni aprobar).

-- §8.5: lo que de unas asistencias todavía no se puede pagar; la usan las funciones de la planilla y del finiquito. Las de
-- asueto o descanso solo aparecen por su revisión. `llave` sirve para contar (un precio, no diez). Sin `security definer`:
-- solo se llama desde las que sí lo son, ya filtradas por la empresa.
CREATE FUNCTION planilla.pendientes_de_las_asistencias(asistencias uuid[])
RETURNS TABLE (asistencia_id uuid, llave uuid, pendiente text)
LANGUAGE sql
STABLE
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT a.id, a.parte, a.con_sueldo, a.sin_trabajo_asignado,
           EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v WHERE v.asistencia_id = a.id AND v.vigente
                      AND v.causa = 'descanso_o_asueto') AS en_descanso
      FROM planilla.asistencias_del_dia a
     WHERE a.id = ANY (asistencias)
  ),
  renglones AS (
    SELECT s.id, s.con_sueldo, r.id AS renglon_id, r.precio_pendiente, r.usa_jornal_de_la_persona AS por_jornal, r.forma AS de_pago,
           r.cantidad, f.id AS forma_id, f.se_suma_al_dia
      FROM suyas s
      JOIN planilla.renglones_del_dia r ON r.asistencia_id = s.id AND r.vigente
      JOIN planilla.tarjetas_del_dia t ON t.id = r.tarjeta_id
      JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
     WHERE NOT s.en_descanso
  )
  SELECT id, CASE WHEN por_jornal THEN id ELSE forma_id END, CASE WHEN por_jornal THEN 'sin_jornal' ELSE 'sin_precio' END
    FROM renglones WHERE precio_pendiente
  UNION ALL
  SELECT id, renglon_id, 'sin_cantidad'
    FROM renglones
   WHERE de_pago = 'destajo' AND cantidad IS NULL AND (NOT con_sueldo OR se_suma_al_dia)
  UNION ALL
  SELECT s.id, s.id, 'sin_labor'
    FROM suyas s
   WHERE NOT s.en_descanso AND NOT s.con_sueldo AND NOT s.sin_trabajo_asignado
     -- Cubren el día sus renglones o, si es más, la parte que ya pagan sus novedades.
     AND s.parte > greatest(
           (SELECT coalesce(sum(r.parte), 0) FROM planilla.renglones_del_dia r
             WHERE r.asistencia_id = s.id AND r.vigente),
           (SELECT coalesce(sum(n.parte_del_dia), 0) FROM planilla.novedades n
             WHERE n.asistencia_del_dia_id = s.id AND n.estado = 'vigente'))
     AND NOT EXISTS (SELECT 1 FROM planilla.novedades n
                      WHERE n.asistencia_del_dia_id = s.id AND n.documento_de_origen_id = s.id
                        AND n.estado = 'vigente' AND n.clase = 'dias')
  UNION ALL
  SELECT s.id, v.id, 'sin_atender'
    FROM suyas s
    JOIN planilla.revisiones_del_dia v ON v.asistencia_id = s.id AND v.vigente AND v.estado = 'pendiente';
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.pendientes_de_las_asistencias(uuid[]) FROM PUBLIC;--> statement-breakpoint

-- §8.5: lo que de los días de una planilla todavía no se puede pagar. En la ordinaria y la complementaria cuentan las
-- personas cuyo grupo ese día es el de la planilla; en el finiquito (§1.2 y caso 18), los días de quienes liquida hasta su
-- fecha de fin, sean del grupo que sean.
CREATE OR REPLACE FUNCTION planilla.dias_pendientes_de_la_planilla(planilla uuid)
RETURNS TABLE (dia_id uuid, cuadrilla text, fecha date, trabajador_id uuid, llave uuid, pendiente text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pedida AS (
    SELECT p.id, p.empresa_id, p.tipo, p.grupo_de_pago_id, p.desde, p.hasta, p.estado
      FROM planilla.planillas p
     WHERE p.id = planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ),
  suyas AS (
    SELECT a.id, a.trabajador_id, d.id AS dia_id, d.fecha, c.nombre
      FROM pedida p
      JOIN planilla.dias_de_cuadrilla d ON d.empresa_id = p.empresa_id
       AND (p.tipo = 'finiquito' OR d.fecha BETWEEN p.desde AND p.hasta)
      JOIN planilla.cuadrillas c ON c.id = d.cuadrilla_id
      JOIN planilla.asistencias_del_dia a ON a.dia_id = d.id
     WHERE d.estado = 'vigente' AND a.vigente AND a.situacion = 'presente'
       AND CASE WHEN p.tipo = 'finiquito' THEN EXISTS (
         SELECT 1 FROM planilla.recibos rc
           JOIN planilla.relaciones_laborales r ON r.id = rc.relacion_id
          WHERE rc.planilla_id = p.id AND rc.vigente AND rc.trabajador_id = a.trabajador_id AND r.fecha_de_fin >= d.fecha)
       ELSE EXISTS (
         SELECT 1 FROM planilla.relaciones_laborales r
           JOIN planilla.condiciones x ON x.relacion_id = r.id
          WHERE r.trabajador_id = a.trabajador_id AND x.grupo_de_pago_id = p.grupo_de_pago_id
            AND r.fecha_de_inicio <= d.fecha AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= d.fecha)
            AND x.vigente_desde <= d.fecha AND (x.vigente_hasta IS NULL OR x.vigente_hasta >= d.fecha))
       END
  )
  SELECT s.dia_id, s.nombre, s.fecha, s.trabajador_id, x.llave, x.pendiente
    FROM suyas s
    JOIN planilla.pendientes_de_las_asistencias(ARRAY(SELECT id FROM suyas)) x ON x.asistencia_id = s.id
  UNION ALL
  -- Lo anotado o quitado después de calcular.
  SELECT d.id, c.nombre, d.fecha, n.trabajador_id, a.id, 'sin_calcular'
    FROM pedida p
    JOIN planilla.novedades n ON n.empresa_id = p.empresa_id AND n.asistencia_del_dia_id IS NOT NULL
     AND ((n.estado = 'vigente' AND n.planilla_id IS NULL
           AND n.grupo_de_pago_id = p.grupo_de_pago_id AND n.fecha BETWEEN p.desde AND p.hasta)
          OR (n.estado = 'anulada' AND n.planilla_id = p.id))
    JOIN planilla.asistencias_del_dia a ON a.id = n.asistencia_del_dia_id
    JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
    JOIN planilla.cuadrillas c ON c.id = d.cuadrilla_id
   WHERE p.estado = 'calculada' AND p.tipo <> 'finiquito'
  UNION ALL
  -- El finiquito no toma días: lo anotado después de calcular quedaría sin pagar.
  SELECT s.dia_id, s.nombre, s.fecha, s.trabajador_id, s.id, 'sin_calcular'
    FROM pedida p
    JOIN suyas s ON true
    JOIN planilla.novedades n ON n.asistencia_del_dia_id = s.id AND n.estado = 'vigente' AND n.clase <> 'monto'
   WHERE p.tipo = 'finiquito' AND p.estado = 'calculada'
     AND NOT EXISTS (SELECT 1 FROM planilla.planillas pn WHERE pn.id = n.planilla_id AND pn.estado IN ('aprobada', 'pagada'))
   ORDER BY 3, 2, 1;
$$;--> statement-breakpoint

-- §1.2 y caso 18: cuántos días de cada quien, hasta su fecha de fin, siguen pendientes o por revisar. Todavía no tienen
-- novedad, así que `pendientes_para_finiquito` no los ve. Solo devuelve un número por persona.
CREATE FUNCTION planilla.dias_sin_completar_para_finiquito(trabajadores uuid[], fines date[])
RETURNS TABLE (trabajador_id uuid, dias integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH suyas AS (
    SELECT a.id, a.trabajador_id, d.id AS dia_id
      FROM unnest(trabajadores, fines) AS t(trabajador_id, fin)
      JOIN planilla.asistencias_del_dia a ON a.trabajador_id = t.trabajador_id
      JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id AND d.fecha <= t.fin
     WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND d.estado = 'vigente' AND a.vigente AND a.situacion = 'presente'
  )
  SELECT s.trabajador_id, count(DISTINCT s.dia_id)::integer
    FROM suyas s
    JOIN planilla.pendientes_de_las_asistencias(ARRAY(SELECT id FROM suyas)) x ON x.asistencia_id = s.id
   GROUP BY s.trabajador_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.dias_sin_completar_para_finiquito(uuid[], date[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.dias_sin_completar_para_finiquito(uuid[], date[]) TO arrancar_app;--> statement-breakpoint

-- §8.5: quien anota es interviniente sin localidad, así que la función deja de devolverla.
DROP FUNCTION planilla.intervinientes_de_los_dias(uuid);--> statement-breakpoint
CREATE FUNCTION planilla.intervinientes_de_los_dias(planilla uuid)
RETURNS TABLE (dia_id uuid, cuadrilla text, fecha date, usuario_id uuid, en timestamptz, personas integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pedida AS (
    SELECT p.id, p.empresa_id, p.desde, p.hasta FROM planilla.planillas p
     WHERE p.id = planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ),
  dias AS (
    SELECT t.dia_id, count(DISTINCT t.trabajador_id)::integer AS personas
      FROM (
        SELECT a.dia_id, a.trabajador_id
          FROM pedida p
          JOIN planilla.novedades n ON n.planilla_id = p.id AND n.empresa_id = p.empresa_id
          JOIN planilla.asistencias_del_dia a ON a.id = n.asistencia_del_dia_id
        UNION ALL
        SELECT v.dia_id, v.trabajador_id
          FROM pedida p
          JOIN planilla.dias_de_cuadrilla d ON d.empresa_id = p.empresa_id AND d.fecha BETWEEN p.desde AND p.hasta
          JOIN planilla.revisiones_del_dia v ON v.dia_id = d.id AND v.vigente
          JOIN planilla.recibos r ON r.planilla_id = p.id AND r.trabajador_id = v.trabajador_id
      ) t
     GROUP BY t.dia_id
  ),
  anotado AS (
    SELECT x.dia_id, u.usuario_id, max(u.en) AS en
      FROM dias x
      CROSS JOIN LATERAL (
        SELECT creado_por, creado_en, actualizado_por, actualizado_en FROM planilla.dias_de_cuadrilla WHERE id = x.dia_id
        UNION ALL
        SELECT creado_por, creado_en, actualizado_por, actualizado_en FROM planilla.asistencias_del_dia WHERE dia_id = x.dia_id
        UNION ALL
        SELECT creado_por, creado_en, actualizado_por, actualizado_en FROM planilla.tarjetas_del_dia WHERE dia_id = x.dia_id
        UNION ALL
        SELECT creado_por, creado_en, actualizado_por, actualizado_en FROM planilla.renglones_del_dia WHERE dia_id = x.dia_id
        UNION ALL
        SELECT atendida_por, atendida_en, NULL, NULL FROM planilla.revisiones_del_dia WHERE dia_id = x.dia_id
      ) f
      CROSS JOIN LATERAL (VALUES (f.creado_por, f.creado_en), (f.actualizado_por, f.actualizado_en)) u(usuario_id, en)
     WHERE u.usuario_id IS NOT NULL
     GROUP BY x.dia_id, u.usuario_id
  )
  SELECT d.id, c.nombre, d.fecha, a.usuario_id, a.en, x.personas
    FROM anotado a
    JOIN dias x ON x.dia_id = a.dia_id
    JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
    JOIN planilla.cuadrillas c ON c.id = d.cuadrilla_id
   ORDER BY d.fecha, c.nombre, d.id, a.usuario_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.intervinientes_de_los_dias(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.intervinientes_de_los_dias(uuid) TO arrancar_app;
