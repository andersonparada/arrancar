-- PL-DIA-6b, hallazgos de la revisión.
-- El precio hacia atrás solo se rechaza si cambia algo ya pagado: el último día con precio se mira antes de la vigencia
-- siguiente del mismo destino (`hasta`; nulo, sin límite).
DROP FUNCTION planilla.ultimo_dia_con_precio(uuid, uuid);--> statement-breakpoint
CREATE FUNCTION planilla.ultimo_dia_con_precio(forma uuid, localidad uuid, hasta date)
RETURNS date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT max(d.fecha)
    FROM planilla.renglones_del_dia r
    JOIN planilla.precios_de_labor p ON p.id = r.precio_de_labor_id
    JOIN planilla.dias_de_cuadrilla d ON d.id = r.dia_id
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.forma_de_labor_id = $1 AND r.vigente AND d.estado = 'vigente' AND ($3 IS NULL OR d.fecha < $3)
     AND CASE WHEN $2 IS NULL THEN p.localidad_id IS NULL ELSE r.localidad_id = $2 END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ultimo_dia_con_precio(uuid, uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ultimo_dia_con_precio(uuid, uuid, date) TO arrancar_app;--> statement-breakpoint

-- «Se pagó aparte» después de calcular el finiquito: el monto no está en el recibo y hay que calcularlo de nuevo.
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
   ORDER BY 3, 2, 1;
$$;
