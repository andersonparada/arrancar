-- Corrige la base de `diferencias_de_la_division`: solo cuentan los traslados de las divisiones anteriores del mismo origen
-- (por `(fecha, creado_en, id)`) y los ajustes de esas. Las filas de una división posterior, o de sus ajustes (que llevan la
-- `fecha_del_hecho` del costo tardío, anterior a esta división), no deben entrar: el reparto desde el segundo costo tardío quedaba mal.
CREATE OR REPLACE FUNCTION cultivos.diferencias_de_la_division(la_division cultivos.divisiones_de_ciclo)
RETURNS TABLE (rubros uuid[], diferencias numeric[])
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH areas AS (
    SELECT round(la_division.area_trasladada_m_2 * 100) AS t, round(la_division.area_del_origen_m_2 * 100) AS o
  ), base AS (
    SELECT c.rubro_id, sum(round(c.monto * 100)) AS centavos
      FROM cultivos.costos_del_ciclo c
     WHERE c.ciclo_id = la_division.ciclo_de_origen_id AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND c.origen IN ('saldo_inicial', 'jornales', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'traslado_entre_ciclos') AND c.rubro_id IS NOT NULL
       AND c.fecha_del_hecho <= la_division.fecha
       AND NOT (c.origen = 'traslado_entre_ciclos' AND (
             c.origen_id IN (SELECT r.id FROM cultivos.renglones_de_division r
                               JOIN cultivos.divisiones_de_ciclo d ON d.id = r.division_id
                              WHERE d.ciclo_de_origen_id = la_division.ciclo_de_origen_id
                                AND (d.fecha, d.creado_en, d.id) >= (la_division.fecha, la_division.creado_en, la_division.id))
          OR c.origen_id IN (SELECT ra.id FROM cultivos.renglones_de_ajuste_de_division ra
                               JOIN cultivos.ajustes_de_division a ON a.id = ra.ajuste_id
                               JOIN cultivos.divisiones_de_ciclo d ON d.id = a.division_id
                              WHERE d.ciclo_de_origen_id = la_division.ciclo_de_origen_id
                                AND (d.fecha, d.creado_en, d.id) >= (la_division.fecha, la_division.creado_en, la_division.id))))
     GROUP BY c.rubro_id
  ), acumulado AS (
    SELECT b.rubro_id, sum(b.centavos) OVER (ORDER BY b.rubro_id) AS acum FROM base b WHERE b.centavos > 0
  ), hasta AS (
    SELECT a.rubro_id, div(2 * a.acum * z.t + z.o, 2 * z.o) AS hasta_aqui FROM acumulado a CROSS JOIN areas z
  ), objetivo AS (
    SELECT h.rubro_id, h.hasta_aqui - coalesce(lag(h.hasta_aqui) OVER (ORDER BY h.rubro_id), 0) AS centavos FROM hasta h
  ), trasladado AS (
    SELECT x.rubro_id, sum(x.centavos) AS centavos FROM (
      SELECT r.rubro_id, round(r.monto * 100) AS centavos FROM cultivos.renglones_de_division r
       WHERE r.division_id = la_division.id
      UNION ALL
      SELECT ra.rubro_id, round(ra.monto * 100) FROM cultivos.renglones_de_ajuste_de_division ra
        JOIN cultivos.ajustes_de_division a ON a.id = ra.ajuste_id WHERE a.division_id = la_division.id
    ) x GROUP BY x.rubro_id
  ), diferencia AS (
    SELECT coalesce(o.rubro_id, t.rubro_id) AS rubro_id, coalesce(o.centavos, 0) - coalesce(t.centavos, 0) AS centavos
      FROM objetivo o FULL JOIN trasladado t ON t.rubro_id = o.rubro_id
  )
  SELECT array_agg(d.rubro_id ORDER BY d.rubro_id), array_agg(d.centavos ORDER BY d.rubro_id)
    FROM diferencia d WHERE d.centavos <> 0
$$;--> statement-breakpoint
