-- PL-IGSS-MIN: lo que las planillas aprobadas de un mes dicen para estimar la cuota mínima del IGSS por persona (afiliados
-- que cotizan) y los períodos de planilla ordinaria ya aprobados. Es de la empresa entera, como la declaración; la ve
-- solo quien prepara, presenta o consulta las cifras.
CREATE FUNCTION planilla.cuota_minima_del_mes(mes_declarado date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  WITH e AS (SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id),
  m AS (SELECT mes_declarado AS desde, (mes_declarado + interval '1 month' - interval '1 day')::date AS hasta),
  del_mes AS (
    SELECT r.id, r.trabajador_id, r.condicion_id, r.localidad_id, r.grupo_de_pago_id, r.periodo_hasta, r.creado_en,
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
  ),
  cuotas AS (
    SELECT d.trabajador_id, coalesce(sum(li.monto), 0) AS monto
      FROM del_mes d
      JOIN planilla.lineas_de_recibo li ON li.recibo_id = d.id AND li.empresa_id = (SELECT id FROM e)
       AND li.naturaleza IN ('igss_laboral', 'igss_laboral_asumida', 'igss_patronal')
     GROUP BY d.trabajador_id
  ),
  pagados AS (
    SELECT trabajador_id, sum(base_seguridad_social) AS salario,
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
            AND p.mes_de_seguridad_social = mes_declarado AND p.estado IN ('aprobada', 'pagada'))
     ORDER BY t.id, c.vigente_desde DESC
  ),
  personas AS (
    SELECT u.trabajador_id, u.condicion_id, u.localidad_id, u.grupo_de_pago_id, true AS con_pagos,
           p.salario, p.varias
      FROM ultimo u JOIN pagados p ON p.trabajador_id = u.trabajador_id
    UNION ALL
    SELECT s.trabajador_id, s.condicion_id, s.localidad_id, s.grupo_de_pago_id, false, 0, false FROM sin_pago s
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
               'relaciones', (
                 SELECT jsonb_agg(jsonb_build_object('desde', rl.fecha_de_inicio, 'hasta', rl.fecha_de_fin))
                   FROM planilla.relaciones_laborales rl, m
                  WHERE rl.trabajador_id = x.trabajador_id AND rl.empresa_id = (SELECT id FROM e)
                    AND rl.fecha_de_inicio <= m.hasta AND (rl.fecha_de_fin IS NULL OR rl.fecha_de_fin >= m.desde)),
               'variasCondiciones', x.varias,
               'conSuspension', EXISTS (
                 SELECT 1 FROM planilla.novedades n, m
                  WHERE n.trabajador_id = x.trabajador_id AND n.empresa_id = (SELECT id FROM e)
                    AND n.estado = 'vigente' AND n.clase = 'suspension_igss' AND n.fecha BETWEEN m.desde AND m.hasta))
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
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.cuota_minima_del_mes(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.cuota_minima_del_mes(date) TO arrancar_app;--> statement-breakpoint
-- Las declaraciones que ya existían no tenían estimado.
UPDATE planilla.declaraciones_de_igss SET ajuste_estimado = 0, ajuste_maximo = 0;
