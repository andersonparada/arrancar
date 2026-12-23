-- PL-DIA-5b: lo que el cálculo y la aprobación necesitan saber de los días sin que importe lo que quien pregunta ve, los
-- intervinientes de quien anota y de quien pone el precio, la escala de los días y dos correcciones de PL-DIA-5a.

-- §6.7: cuántos días trabajó cada quien entre dos fechas, en cualquier lado, sin decir dónde.
CREATE FUNCTION planilla.dias_trabajados_en_la_semana(trabajadores uuid[], desde date, hasta date)
RETURNS TABLE (trabajador_id uuid, dias integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT t.trabajador_id, count(DISTINCT t.fecha)::integer
    FROM (
      SELECT a.trabajador_id, d.fecha
        FROM planilla.asistencias_del_dia a
        JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
       WHERE d.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND d.estado = 'vigente' AND a.vigente
         AND a.situacion = 'presente' AND a.trabajador_id = ANY (trabajadores)
      UNION ALL
      SELECT n.trabajador_id, n.fecha
        FROM planilla.novedades n
       WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND n.estado = 'vigente' AND n.trabajador_id = ANY (trabajadores)
         AND n.clase IN ('dias', 'unidades', 'horas_ordinarias')
      UNION ALL
      SELECT a.trabajador_id, j.fecha
        FROM planilla.asistentes_de_jornada a
        JOIN planilla.jornadas_de_cuadrilla j ON j.id = a.jornada_id
       WHERE j.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND j.estado = 'vigente' AND a.vigente
         AND a.se_paga_por IN ('tarea', 'sueldo') AND a.trabajador_id = ANY (trabajadores)
    ) t
   WHERE t.fecha BETWEEN desde AND hasta
   GROUP BY t.trabajador_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.dias_trabajados_en_la_semana(uuid[], date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.dias_trabajados_en_la_semana(uuid[], date, date) TO arrancar_app;--> statement-breakpoint

-- §8.5: lo que de los días de una planilla todavía no se puede pagar. Cuentan las personas cuyo grupo ese día es el de la
-- planilla; las de asueto o descanso solo aparecen por su revisión. `llave` sirve para contar (un precio, no diez).
CREATE FUNCTION planilla.dias_pendientes_de_la_planilla(planilla uuid)
RETURNS TABLE (dia_id uuid, cuadrilla text, fecha date, trabajador_id uuid, llave uuid, pendiente text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pedida AS (
    SELECT p.id, p.empresa_id, p.grupo_de_pago_id, p.desde, p.hasta, p.estado
      FROM planilla.planillas p
     WHERE p.id = planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND p.tipo <> 'finiquito'
  ),
  suyas AS (
    SELECT a.id, a.trabajador_id, a.parte, a.con_sueldo, a.sin_trabajo_asignado, d.id AS dia_id, d.fecha, c.nombre,
           EXISTS (SELECT 1 FROM planilla.revisiones_del_dia v WHERE v.asistencia_id = a.id AND v.vigente
                      AND v.causa = 'descanso_o_asueto') AS en_descanso
      FROM pedida p
      JOIN planilla.dias_de_cuadrilla d ON d.empresa_id = p.empresa_id AND d.fecha BETWEEN p.desde AND p.hasta
      JOIN planilla.cuadrillas c ON c.id = d.cuadrilla_id
      JOIN planilla.asistencias_del_dia a ON a.dia_id = d.id
     WHERE d.estado = 'vigente' AND a.vigente AND a.situacion = 'presente'
       AND EXISTS (
         SELECT 1 FROM planilla.relaciones_laborales r
           JOIN planilla.condiciones x ON x.relacion_id = r.id
          WHERE r.trabajador_id = a.trabajador_id AND x.grupo_de_pago_id = p.grupo_de_pago_id
            AND r.fecha_de_inicio <= d.fecha AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin >= d.fecha)
            AND x.vigente_desde <= d.fecha AND (x.vigente_hasta IS NULL OR x.vigente_hasta >= d.fecha))
  ),
  renglones AS (
    SELECT s.*, r.id AS renglon_id, r.precio_pendiente, r.usa_jornal_de_la_persona AS por_jornal, r.forma AS de_pago,
           r.cantidad, f.id AS forma_id, f.se_suma_al_dia
      FROM suyas s
      JOIN planilla.renglones_del_dia r ON r.asistencia_id = s.id AND r.vigente
      JOIN planilla.tarjetas_del_dia t ON t.id = r.tarjeta_id
      JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
     WHERE NOT s.en_descanso
  )
  SELECT dia_id, nombre, fecha, trabajador_id, CASE WHEN por_jornal THEN id ELSE forma_id END,
         CASE WHEN por_jornal THEN 'sin_jornal' ELSE 'sin_precio' END
    FROM renglones WHERE precio_pendiente
  UNION ALL
  SELECT dia_id, nombre, fecha, trabajador_id, renglon_id, 'sin_cantidad'
    FROM renglones
   WHERE de_pago = 'destajo' AND cantidad IS NULL AND (NOT con_sueldo OR se_suma_al_dia)
  UNION ALL
  SELECT s.dia_id, s.nombre, s.fecha, s.trabajador_id, s.id, 'sin_labor'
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
  SELECT s.dia_id, s.nombre, s.fecha, s.trabajador_id, v.id, 'sin_atender'
    FROM suyas s
    JOIN planilla.revisiones_del_dia v ON v.asistencia_id = s.id AND v.vigente AND v.estado = 'pendiente'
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
   WHERE p.estado = 'calculada'
   ORDER BY 3, 2, 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.dias_pendientes_de_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.dias_pendientes_de_la_planilla(uuid) TO arrancar_app;--> statement-breakpoint

-- §8.5: quienes anotaron los días que la planilla paga o que tienen algo por revisar de su gente (S1).
CREATE FUNCTION planilla.intervinientes_de_los_dias(planilla uuid)
RETURNS TABLE (dia_id uuid, cuadrilla text, fecha date, localidad_id uuid, usuario_id uuid, en timestamptz, personas integer)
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
  SELECT d.id, c.nombre, d.fecha, d.localidad_id, a.usuario_id, a.en, x.personas
    FROM anotado a
    JOIN dias x ON x.dia_id = a.dia_id
    JOIN planilla.dias_de_cuadrilla d ON d.id = a.dia_id
    JOIN planilla.cuadrillas c ON c.id = d.cuadrilla_id
   ORDER BY d.fecha, c.nombre, d.id, a.usuario_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.intervinientes_de_los_dias(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.intervinientes_de_los_dias(uuid) TO arrancar_app;--> statement-breakpoint

-- §8.5: quien puso un precio que la planilla paga tampoco la aprueba.
CREATE FUNCTION planilla.precios_usados_en_la_planilla(planilla uuid)
RETURNS TABLE (precio_id uuid, labor text, fecha date, usuario_id uuid, en timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pagados AS (
    SELECT n.id, n.documento_de_origen_id, n.fecha
      FROM planilla.novedades n
     WHERE n.planilla_id = planilla AND n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND n.estado = 'vigente' AND n.asistencia_del_dia_id IS NOT NULL
  ),
  renglones AS (
    SELECT r.precio_de_labor_id, p.fecha FROM pagados p JOIN planilla.renglones_del_dia r ON r.novedad_id = p.id
    UNION ALL
    SELECT r.precio_de_labor_id, p.fecha FROM pagados p JOIN planilla.renglones_del_dia r ON r.id = p.documento_de_origen_id
  )
  SELECT q.id, l.nombre, max(x.fecha), q.creado_por, q.creado_en
    FROM renglones x
    JOIN planilla.precios_de_labor q ON q.id = x.precio_de_labor_id
    JOIN planilla.formas_de_labor f ON f.id = q.forma_de_labor_id
    JOIN planilla.labores l ON l.id = f.labor_id
   WHERE q.creado_por IS NOT NULL
   GROUP BY q.id, l.nombre, q.creado_por, q.creado_en
   ORDER BY l.nombre, q.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.precios_usados_en_la_planilla(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.precios_usados_en_la_planilla(uuid) TO arrancar_app;--> statement-breakpoint

-- Corrección de 5a: la actividad del mínimo también cuenta la parte del día que quedó sin labor (nula: la de la condición).
CREATE OR REPLACE FUNCTION planilla.actividades_de_las_asistencias(asistencias uuid[])
RETURNS TABLE (asistencia_id uuid, actividad text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT r.asistencia_id, l.actividad
    FROM planilla.renglones_del_dia r
    JOIN planilla.tarjetas_del_dia t ON t.id = r.tarjeta_id
    JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
    JOIN planilla.labores l ON l.id = f.labor_id
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND r.asistencia_id = ANY (asistencias) AND r.vigente
  UNION
  SELECT a.id, NULL
    FROM planilla.asistencias_del_dia a
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND a.id = ANY (asistencias) AND a.vigente
     AND a.parte > (SELECT coalesce(sum(r.parte), 0) FROM planilla.renglones_del_dia r
                     WHERE r.asistencia_id = a.id AND r.vigente);
$$;--> statement-breakpoint

-- Corrección de 5a: con cero, nulo o un número negativo de días se borrarían los borradores de todos.
CREATE OR REPLACE FUNCTION planilla.depurar_borradores_del_dia(dias integer)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
DECLARE
  borrados integer;
BEGIN
  IF dias IS NULL OR dias < 1 THEN
    RAISE EXCEPTION USING ERRCODE = 'invalid_parameter_value', MESSAGE = 'dias_no_validos';
  END IF;
  DELETE FROM planilla.borradores_del_dia b
   WHERE b.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND b.actualizado_en < now() - make_interval(days => dias);
  GET DIAGNOSTICS borrados = ROW_COUNT;
  RETURN borrados;
END $$;--> statement-breakpoint

-- Los días se guardan con dos decimales; los de El día de la cuadrilla, con hasta cuatro cuando la parte no cabe en dos
-- (dos mitades de 0.625 y 0.375 tienen que sumar justo un día).
CREATE FUNCTION planilla.ajustar_cantidad_de_novedad()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  NEW.cantidad := CASE WHEN NEW.clase = 'dias' AND NEW.cantidad <> round(NEW.cantidad, 2)
                       THEN trim_scale(round(NEW.cantidad, 4)) ELSE round(NEW.cantidad, 2) END;
  RETURN NEW;
END $$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ajustar_cantidad_de_novedad() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER ajustar_cantidad BEFORE INSERT OR UPDATE OF cantidad ON planilla.novedades
  FOR EACH ROW EXECUTE FUNCTION planilla.ajustar_cantidad_de_novedad();
