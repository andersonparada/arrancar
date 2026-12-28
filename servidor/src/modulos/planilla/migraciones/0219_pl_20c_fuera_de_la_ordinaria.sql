-- PL-20c: la planilla de Bono 14 o aguinaldo no es una ordinaria. No entra en la declaración del IGSS ni en la cuota
-- mínima del mes (su base es cero), no espera días ni jornadas de cuadrilla, no detiene la anotación de un día de su fecha
-- y solo un cambio de embargo obliga a recalcularla. Lo demás de cada función queda igual.
CREATE OR REPLACE FUNCTION planilla.resumen_para_declarar(mes_declarado date)
RETURNS TABLE (
  trabajadores integer,
  base numeric,
  laboral numeric,
  patronal numeric,
  irtra numeric,
  intecap numeric,
  altas integer,
  bajas integer,
  afiliados_sin_numero integer,
  planillas_sin_aprobar integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH e AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  del_mes AS (
    SELECT r.id, r.trabajador_id, r.relacion_id, r.base_seguridad_social
      FROM planilla.recibos r
      JOIN planilla.planillas p ON p.id = r.planilla_id AND p.empresa_id = r.empresa_id
     WHERE r.empresa_id = (SELECT id FROM e)
       AND p.mes_de_seguridad_social = mes_declarado
       AND p.estado IN ('aprobada', 'pagada')
       AND r.vigente
       AND r.cotiza_igss
       AND p.tipo NOT IN ('aguinaldo', 'bono_14')
  ),
  cuotas AS (
    SELECT coalesce(sum(l.monto) FILTER (WHERE l.naturaleza IN ('igss_laboral', 'igss_laboral_asumida')), 0) AS laboral,
           coalesce(sum(l.monto) FILTER (WHERE l.naturaleza = 'igss_patronal'), 0) AS patronal,
           coalesce(sum(l.monto) FILTER (WHERE l.naturaleza = 'irtra'), 0) AS irtra,
           coalesce(sum(l.monto) FILTER (WHERE l.naturaleza = 'intecap'), 0) AS intecap
      FROM planilla.lineas_de_recibo l
     WHERE l.empresa_id = (SELECT id FROM e)
       AND l.recibo_id IN (SELECT id FROM del_mes)
  ),
  personas AS (
    SELECT DISTINCT d.trabajador_id, d.relacion_id FROM del_mes d
  )
  SELECT
    (SELECT count(DISTINCT trabajador_id) FROM personas)::integer,
    (SELECT coalesce(sum(base_seguridad_social), 0) FROM del_mes),
    c.laboral, c.patronal, c.irtra, c.intecap,
    (SELECT count(DISTINCT pe.trabajador_id) FROM personas pe
       JOIN planilla.relaciones_laborales rl ON rl.id = pe.relacion_id AND rl.empresa_id = (SELECT id FROM e)
      WHERE rl.fecha_de_inicio >= mes_declarado
        AND rl.fecha_de_inicio < (mes_declarado + interval '1 month'))::integer,
    (SELECT count(DISTINCT pe.trabajador_id) FROM personas pe
       JOIN planilla.relaciones_laborales rl ON rl.id = pe.relacion_id AND rl.empresa_id = (SELECT id FROM e)
      WHERE rl.fecha_de_fin >= mes_declarado
        AND rl.fecha_de_fin < (mes_declarado + interval '1 month'))::integer,
    (SELECT count(DISTINCT pe.trabajador_id) FROM personas pe
       JOIN planilla.trabajadores t ON t.id = pe.trabajador_id AND t.empresa_id = (SELECT id FROM e)
      WHERE coalesce(btrim(t.numero_de_afiliacion), '') = '')::integer,
    (SELECT count(*) FROM planilla.planillas p
      WHERE p.empresa_id = (SELECT id FROM e)
        AND p.mes_de_seguridad_social = mes_declarado
        AND p.estado IN ('borrador', 'calculada')
        AND p.tipo NOT IN ('aguinaldo', 'bono_14'))::integer
  FROM cuotas c;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.cuota_minima_del_mes(mes_declarado date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH e AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  m AS (SELECT mes_declarado AS desde, (mes_declarado + interval '1 month' - interval '1 day')::date AS hasta),
  del_mes AS (
    SELECT r.id, r.trabajador_id, r.condicion_id, r.localidad_id, r.grupo_de_pago_id, r.periodo_desde, r.periodo_hasta,
           r.creado_en,
           r.base_seguridad_social, c.actividad, l.departamento_codigo
      FROM planilla.recibos r
      JOIN planilla.planillas p ON p.id = r.planilla_id AND p.empresa_id = r.empresa_id
      JOIN planilla.condiciones c ON c.id = r.condicion_id AND c.empresa_id = r.empresa_id
      LEFT JOIN empresas.localidades l ON l.id = r.localidad_id AND l.empresa_id = r.empresa_id
     WHERE r.empresa_id = (SELECT id FROM e)
       AND p.mes_de_seguridad_social = mes_declarado
       AND p.estado IN ('aprobada', 'pagada')
       AND r.vigente
       AND r.cotiza_igss
       AND p.tipo NOT IN ('aguinaldo', 'bono_14')
  ),
  cuotas AS (
    SELECT d.trabajador_id, coalesce(sum(li.monto), 0) AS monto
      FROM del_mes d
      JOIN planilla.lineas_de_recibo li ON li.recibo_id = d.id AND li.empresa_id = (SELECT id FROM e)
       AND li.naturaleza IN ('igss_laboral', 'igss_laboral_asumida', 'igss_patronal')
     GROUP BY d.trabajador_id
  ),
  pagados AS (
    SELECT trabajador_id, sum(base_seguridad_social) AS salario, min(periodo_desde) AS desde,
           count(DISTINCT (actividad, departamento_codigo, grupo_de_pago_id)) > 1 AS varias
      FROM del_mes
     GROUP BY trabajador_id
  ),
  ultimo AS (
    SELECT DISTINCT ON (trabajador_id) trabajador_id, condicion_id, localidad_id, grupo_de_pago_id
      FROM del_mes
     ORDER BY trabajador_id, periodo_hasta DESC, creado_en DESC
  ),
  -- Afiliados que siguieron en la empresa en el mes sin ningún recibo aprobado: la norma no dice qué hacer, se listan.
  sin_pago AS (
    SELECT DISTINCT ON (t.id) t.id AS trabajador_id, c.id AS condicion_id, c.localidad_id, c.grupo_de_pago_id
      FROM planilla.trabajadores t
      JOIN planilla.relaciones_laborales rl ON rl.trabajador_id = t.id AND rl.empresa_id = t.empresa_id
      JOIN planilla.condiciones c ON c.relacion_id = rl.id AND c.empresa_id = rl.empresa_id, m
     WHERE t.empresa_id = (SELECT id FROM e)
       AND t.afiliado_igss
       AND EXISTS (SELECT 1 FROM del_mes)
       AND rl.fecha_de_inicio <= m.hasta AND (rl.fecha_de_fin IS NULL OR rl.fecha_de_fin >= m.desde)
       AND c.vigente_desde <= m.hasta AND (c.vigente_hasta IS NULL OR c.vigente_hasta >= m.desde)
       AND NOT EXISTS (
         SELECT 1 FROM planilla.recibos r
           JOIN planilla.planillas p ON p.id = r.planilla_id AND p.empresa_id = r.empresa_id
          WHERE r.trabajador_id = t.id AND r.empresa_id = t.empresa_id AND r.vigente
            AND p.mes_de_seguridad_social = mes_declarado AND p.estado IN ('aprobada', 'pagada') AND p.tipo NOT IN ('aguinaldo', 'bono_14'))
     ORDER BY t.id, c.vigente_desde DESC
  ),
  personas AS (
    SELECT u.trabajador_id, u.condicion_id, u.localidad_id, u.grupo_de_pago_id, true AS con_pagos,
           p.salario, p.varias, least(p.desde, mes_declarado) AS revisar_desde
      FROM ultimo u JOIN pagados p ON p.trabajador_id = u.trabajador_id
    UNION ALL
    SELECT s.trabajador_id, s.condicion_id, s.localidad_id, s.grupo_de_pago_id, false, 0, false, mes_declarado FROM sin_pago s
  )
  SELECT jsonb_build_object(
    'personas', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
               'trabajadorId', x.trabajador_id,
               'nombre', te.nombre_mostrar,
               'salario', x.salario::text,
               'cuotas', coalesce(q.monto, 0)::text,
               'conPagos', x.con_pagos,
               'destino', c.destino_del_costo,
               'localidadId', x.localidad_id,
               'actividad', c.actividad,
               'departamentoCodigo', l.departamento_codigo,
               'grupoId', g.id,
               'periodicidad', g.periodicidad,
               'fechaAncla', g.fecha_ancla,
               -- Desde 13 días antes del mes: la semana o catorcena que cierra en él puede empezar en el anterior.
               'relaciones', coalesce((
                 SELECT jsonb_agg(jsonb_build_object('desde', rl.fecha_de_inicio, 'hasta', rl.fecha_de_fin))
                   FROM planilla.relaciones_laborales rl, m
                  WHERE rl.trabajador_id = x.trabajador_id AND rl.empresa_id = (SELECT id FROM e)
                    AND rl.fecha_de_inicio <= m.hasta AND (rl.fecha_de_fin IS NULL OR rl.fecha_de_fin >= m.desde - 13)),
                 '[]'::jsonb),
               'variasCondiciones', x.varias,
               -- La suspensión es un motivo de ausencia y cubre `cantidad` días desde su fecha.
               'conSuspension', EXISTS (
                 SELECT 1 FROM planilla.novedades n, m
                  WHERE n.trabajador_id = x.trabajador_id AND n.empresa_id = (SELECT id FROM e)
                    AND n.estado = 'vigente' AND n.clase = 'ausencia' AND n.motivo_de_ausencia = 'suspension_igss'
                    AND n.fecha <= m.hasta AND n.fecha + (ceil(n.cantidad)::int - 1) >= x.revisar_desde))
             ORDER BY te.nombre_mostrar, x.trabajador_id)
        FROM personas x
        JOIN planilla.trabajadores t ON t.id = x.trabajador_id AND t.empresa_id = (SELECT id FROM e)
        JOIN terceros.terceros te ON te.id = t.tercero_id AND te.cuenta_id = t.cuenta_id
        JOIN planilla.condiciones c ON c.id = x.condicion_id AND c.empresa_id = (SELECT id FROM e)
        JOIN planilla.grupos_de_pago g ON g.id = x.grupo_de_pago_id AND g.empresa_id = (SELECT id FROM e)
        LEFT JOIN empresas.localidades l ON l.id = x.localidad_id AND l.empresa_id = (SELECT id FROM e)
        LEFT JOIN cuotas q ON q.trabajador_id = x.trabajador_id), '[]'::jsonb),
    'periodos', coalesce((
      SELECT jsonb_agg(jsonb_build_object('grupoId', p.grupo_de_pago_id, 'desde', p.desde, 'hasta', p.hasta))
        FROM planilla.planillas p, m
       WHERE p.empresa_id = (SELECT id FROM e) AND p.tipo = 'ordinaria' AND p.estado IN ('aprobada', 'pagada')
         AND p.hasta BETWEEN m.desde AND m.hasta), '[]'::jsonb));
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.planillas_de_la_fecha(grupos uuid[], dia date)
RETURNS TABLE (planilla_id uuid, grupo_de_pago_id uuid, numero integer, anio smallint, estado text)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT p.id, p.grupo_de_pago_id, p.numero, p.anio, p.estado
    FROM planilla.planillas p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.grupo_de_pago_id = ANY (grupos)
     AND p.tipo NOT IN ('finiquito', 'aguinaldo', 'bono_14')
     AND p.estado <> 'anulada'
     AND dia BETWEEN p.desde AND p.hasta
   ORDER BY p.id
     FOR SHARE;
$$;
--> statement-breakpoint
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
     WHERE p.id = planilla AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND p.tipo NOT IN ('aguinaldo', 'bono_14')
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
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.jornadas_pendientes_de_la_planilla(planilla uuid)
RETURNS TABLE (jornada_id uuid, cuadrilla text, fecha date, personas integer, pendiente text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH pedida AS (
    SELECT p.id, p.empresa_id, p.grupo_de_pago_id, p.desde, p.hasta
      FROM planilla.planillas p
     WHERE p.id = planilla
       AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND p.tipo NOT IN ('aguinaldo', 'bono_14')
  )
  SELECT j.id, c.nombre, j.fecha, j.personas::integer,
         CASE WHEN j.fecha < p.desde THEN 'sin_repartir_anterior' ELSE 'sin_repartir' END
    FROM pedida p
    JOIN planilla.jornadas_de_cuadrilla j ON j.grupo_de_pago_id = p.grupo_de_pago_id AND j.empresa_id = p.empresa_id
    JOIN planilla.cuadrillas c ON c.id = j.cuadrilla_id
   WHERE j.fecha <= p.hasta
     AND j.clase = 'propia'
     AND j.estado = 'vigente'
     AND j.repartida_en IS NULL
  UNION ALL
  SELECT j.id, c.nombre, j.fecha, count(DISTINCT n.trabajador_id)::integer, 'sin_calcular'
    FROM pedida p
    JOIN planilla.novedades n ON n.empresa_id = p.empresa_id AND n.origen = 'cuadrilla'
     AND ((n.estado = 'vigente' AND n.planilla_id IS NULL
           AND n.grupo_de_pago_id = p.grupo_de_pago_id AND n.fecha BETWEEN p.desde AND p.hasta)
          OR (n.estado = 'anulada' AND n.planilla_id = p.id))
    JOIN planilla.jornadas_de_cuadrilla j ON j.id = n.documento_de_origen_id
    JOIN planilla.cuadrillas c ON c.id = j.cuadrilla_id
   GROUP BY j.id, c.nombre, j.fecha
   ORDER BY 3, 2, 1;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.novedades_de_descuentos_por_tomar(planilla uuid)
RETURNS TABLE (trabajador_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT n.trabajador_id
    FROM planilla.planillas p
    JOIN planilla.novedades n ON n.empresa_id = p.empresa_id
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo NOT IN ('aguinaldo', 'bono_14')
     AND n.origen = 'descuentos' AND n.estado = 'vigente'
     AND CASE WHEN p.tipo = 'finiquito' THEN
           n.planilla_id IS DISTINCT FROM p.id
           AND NOT EXISTS (SELECT 1 FROM planilla.planillas t WHERE t.id = n.planilla_id AND t.estado IN ('aprobada', 'pagada'))
           AND EXISTS (
             SELECT 1 FROM planilla.recibos rc
               JOIN planilla.relaciones_laborales r ON r.id = rc.relacion_id
              WHERE rc.planilla_id = p.id AND rc.trabajador_id = n.trabajador_id AND rc.vigente
                AND n.fecha <= r.fecha_de_fin
                AND NOT EXISTS (SELECT 1 FROM planilla.relaciones_laborales previa
                                 WHERE previa.empresa_id = r.empresa_id AND previa.trabajador_id = r.trabajador_id
                                   AND previa.fecha_de_fin < r.fecha_de_inicio AND n.fecha <= previa.fecha_de_fin))
         ELSE
           n.planilla_id IS NULL AND n.grupo_de_pago_id = p.grupo_de_pago_id AND n.fecha BETWEEN p.desde AND p.hasta
           AND EXISTS (SELECT 1 FROM planilla.recibos rc
                        WHERE rc.planilla_id = p.id AND rc.trabajador_id = n.trabajador_id AND rc.vigente)
         END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.descuentos_cambiados_tras_calcular(planilla uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*)
    FROM planilla.planillas p
    JOIN planilla.descuentos_programados d ON d.empresa_id = p.empresa_id
   WHERE p.id = planilla
     AND p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.tipo <> 'complementaria'
     -- A la de una prestación anual solo la cambian los embargos: no descuenta nada más.
     AND (p.tipo NOT IN ('aguinaldo', 'bono_14') OR d.clase IN ('embargo_alimentos', 'embargo_comun'))
     AND (((d.actualizado_en > p.calculada_en
            -- Autorizar o quitar un traslado cambia lo del mes y lo que le falta a las dos órdenes.
            OR EXISTS (
              SELECT 1 FROM planilla.autorizaciones_de_embargos a
               WHERE a.empresa_id = p.empresa_id AND a.tipo = 'reasignar' AND a.estado IN ('autorizada', 'sin_efecto')
                 AND d.id IN (a.descuento_id, a.orden_destino_id)
                 AND (a.resuelta_en > p.calculada_en OR EXISTS (
                   SELECT 1 FROM planilla.autorizaciones_de_embargos q
                    WHERE q.deja_sin_efecto_a_id = a.id AND q.tipo = 'quitar_autorizacion' AND q.estado = 'autorizada'
                      AND q.resuelta_en > p.calculada_en))))
           AND (EXISTS (SELECT 1 FROM planilla.lineas_de_recibo l
                          JOIN planilla.recibos rc ON rc.id = l.recibo_id
                         WHERE l.descuento_programado_id = d.id AND rc.planilla_id = p.id AND rc.vigente)
             OR (d.estado = 'vigente'
                 AND EXISTS (
                   SELECT 1 FROM planilla.recibos rc
                    WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente
                      AND CASE
                            WHEN p.tipo = 'finiquito' THEN planilla.entra_al_finiquito(
                              d.id, rc.periodo_hasta, greatest(p.hasta, (now() AT TIME ZONE 'America/Guatemala')::date))
                            ELSE d.fecha_de_inicio <= p.hasta END))))
       OR (p.tipo = 'finiquito'
           AND d.estado = 'vigente'
           AND d.clase IN ('embargo_alimentos', 'embargo_comun')
           AND EXISTS (
             SELECT 1 FROM planilla.recibos rc
              WHERE rc.planilla_id = p.id AND rc.trabajador_id = d.trabajador_id AND rc.vigente
                AND d.fecha_de_inicio > greatest((p.calculada_en AT TIME ZONE 'America/Guatemala')::date, rc.periodo_hasta)
                AND planilla.entra_al_finiquito(d.id, rc.periodo_hasta, (now() AT TIME ZONE 'America/Guatemala')::date))));
$$;
