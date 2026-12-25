-- PL-11b, revisión: la gente con sueldo anotada en una labor después de calcular y antes de aprobar detiene la
-- aprobación («vuelva a calcular»), igual que lo que sí deja novedad.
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
    -- El finiquito sí toma montos: cuentan los que todavía no tomó (lo que se paga aparte después de calcular).
    JOIN planilla.novedades n ON n.asistencia_del_dia_id = s.id AND n.estado = 'vigente'
     AND (n.clase <> 'monto' OR n.planilla_id IS DISTINCT FROM p.id)
   WHERE p.tipo = 'finiquito' AND p.estado = 'calculada'
     AND NOT EXISTS (SELECT 1 FROM planilla.planillas pn WHERE pn.id = n.planilla_id AND pn.estado IN ('aprobada', 'pagada'))
  UNION
  -- La labor de alguien con sueldo anotada después de calcular: no tiene novedad, así que se sabe porque el sueldo de su
  -- recibo no tiene parte para esa tarjeta. Sin recalcular, la siembra se quedaría sin ese costo y sin el estimado.
  SELECT d.id, c.nombre, d.fecha, g.trabajador_id, a.id, 'sin_calcular'
    FROM pedida p
    JOIN planilla.recibos r ON r.planilla_id = p.id AND r.vigente
    JOIN planilla.renglones_del_dia g
      ON g.trabajador_id = r.trabajador_id AND g.empresa_id = p.empresa_id AND g.vigente AND g.parte > 0
    JOIN planilla.asistencias_del_dia a ON a.id = g.asistencia_id AND a.vigente AND a.con_sueldo
    JOIN planilla.dias_de_cuadrilla d ON d.id = g.dia_id AND d.estado = 'vigente' AND d.fecha BETWEEN p.desde AND p.hasta
    JOIN planilla.cuadrillas c ON c.id = d.cuadrilla_id
   WHERE p.estado = 'calculada'
     -- Los recibos que pagan sueldo, y las tarjetas que ese sueldo sí alcanzó.
     AND EXISTS (
       SELECT 1 FROM planilla.lineas_de_recibo l JOIN planilla.conceptos k ON k.id = l.concepto_id
        WHERE l.recibo_id = r.id AND l.monto > 0
          AND (k.clave_de_sistema = 'sueldo_ordinario'
               OR (l.origen = 'condicion' AND l.naturaleza = 'salario_ordinario')))
     AND NOT EXISTS (
       SELECT 1 FROM planilla.repartos_de_linea x
         JOIN planilla.lineas_de_recibo l ON l.id = x.linea_id
         JOIN planilla.conceptos k ON k.id = l.concepto_id
        WHERE x.recibo_id = r.id AND x.tarjeta_id = g.tarjeta_id
          AND (k.clave_de_sistema = 'sueldo_ordinario'
               OR (l.origen = 'condicion' AND l.naturaleza = 'salario_ordinario')))
   ORDER BY 3, 2, 1;
$$;
