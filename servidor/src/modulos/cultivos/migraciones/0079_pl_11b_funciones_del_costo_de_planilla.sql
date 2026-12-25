-- PL-11b (diseno-dia-de-la-cuadrilla.md §13): el costo de la planilla entra al auxiliar con el origen `planilla` y su
-- trabajo común del campo, a la bolsa. Las funciones que listan los orígenes de cargo o suman la bolsa los aprenden.

CREATE OR REPLACE FUNCTION cultivos.diferencias_de_la_division(la_division cultivos.divisiones_de_ciclo)
RETURNS TABLE (rubros uuid[], diferencias numeric[])
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH areas AS (
    SELECT round(la_division.area_trasladada_m_2 * 100) AS t, round(la_division.area_del_origen_m_2 * 100) AS o
  ), base AS (
    SELECT c.rubro_id, sum(round(c.monto * 100)) AS centavos
      FROM cultivos.costos_del_ciclo c
     WHERE c.ciclo_id = la_division.ciclo_de_origen_id AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND c.origen IN ('saldo_inicial', 'jornales', 'planilla', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'traslado_entre_ciclos') AND c.rubro_id IS NOT NULL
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
        JOIN cultivos.ajustes_de_division a ON a.id = ra.ajuste_id
       WHERE a.division_id = la_division.id AND a.tratamiento <> 'desde_variacion'
    ) x GROUP BY x.rubro_id
  ), diferencia AS (
    SELECT coalesce(o.rubro_id, t.rubro_id) AS rubro_id, coalesce(o.centavos, 0) - coalesce(t.centavos, 0) AS centavos
      FROM objetivo o FULL JOIN trasladado t ON t.rubro_id = o.rubro_id
  )
  SELECT array_agg(d.rubro_id ORDER BY d.rubro_id), array_agg(d.centavos ORDER BY d.rubro_id)
    FROM diferencia d WHERE d.centavos <> 0
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION cultivos.repartir_costo_tardio(fila uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  la_fila cultivos.costos_del_ciclo%ROWTYPE;
BEGIN
  SELECT c.* INTO la_fila FROM cultivos.costos_del_ciclo c WHERE c.id = fila AND c.empresa_id = la_empresa;
  IF NOT FOUND OR la_fila.rubro_id IS NULL OR la_fila.origen = 'traslado_entre_ciclos'
     OR la_fila.origen NOT IN ('saldo_inicial', 'jornales', 'planilla', 'insumos', 'asignacion', 'reparto', 'depreciacion', 'renta_en_especie', 'recalculo_de_insumos', 'traslado_entre_ciclos') THEN RETURN; END IF;
  PERFORM 1 FROM cultivos.ciclos c WHERE c.id = la_fila.ciclo_id AND c.empresa_id = la_empresa FOR SHARE;
  PERFORM cultivos.repartir_en_divisiones(la_fila.ciclo_id, la_fila.fecha_del_hecho, la_fila.fecha, la_fila.id, NULL, NULL);
END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION cultivos.saldos_de_auxiliares(p_fecha date)
RETURNS TABLE (rol text, llave uuid, etiqueta text, monto_centavos bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ),
  inicio AS (
    SELECT i.fecha_de_inicio AS dia FROM empresas.cargas_iniciales i WHERE i.empresa_id = (SELECT id FROM empresa)
  ),
  de_ciclos AS (
    SELECT CASE WHEN c.clase = 'formacion' THEN 'plantaciones_en_formacion' ELSE 'cultivos_en_proceso' END AS rol,
           c.cultivo_id AS llave,
           sum(round(k.monto * 100))::bigint AS monto
      FROM cultivos.costos_del_ciclo k
      JOIN cultivos.ciclos c ON c.id = k.ciclo_id AND c.empresa_id = k.empresa_id
     WHERE k.empresa_id = (SELECT id FROM empresa) AND cultivos.fecha_para_saldos(k.fecha, k.fecha_del_hecho, (SELECT dia FROM inicio)) <= p_fecha
     GROUP BY 1, 2
  ),
  de_la_bolsa AS (
    SELECT 'costos_agricolas_por_distribuir'::text AS rol, m.localidad_id AS llave, sum(round(m.monto * 100))::bigint AS monto
      FROM (
        SELECT a.localidad_id, a.monto FROM cultivos.asignaciones a
         WHERE a.empresa_id = (SELECT id FROM empresa) AND a.ciclo_id IS NULL AND a.estado = 'vigente' AND a.fecha <= p_fecha
        UNION ALL
        SELECT d.localidad_id, d.monto FROM cultivos.cargos_por_depreciacion d
         WHERE d.empresa_id = (SELECT id FROM empresa) AND d.ciclo_id IS NULL AND d.estado = 'vigente' AND d.fecha <= p_fecha
        UNION ALL
        SELECT p.localidad_id, CASE WHEN p.tipo = 'reversa' THEN -1 ELSE 1 END * (p.salarial + p.cargas - p.liberaciones)
          FROM cultivos.costos_de_planilla p
         WHERE p.empresa_id = (SELECT id FROM empresa) AND p.ciclo_id IS NULL AND p.fecha <= p_fecha
        UNION ALL
        SELECT r.localidad_id, -r.monto FROM cultivos.repartos r
         WHERE r.empresa_id = (SELECT id FROM empresa) AND r.estado = 'vigente' AND r.fecha <= p_fecha
      ) m
     GROUP BY m.localidad_id
  )
  SELECT s.rol, s.llave, coalesce(cu.nombre, lo.nombre, '') AS etiqueta, s.monto AS monto_centavos
    FROM (SELECT * FROM de_ciclos UNION ALL SELECT * FROM de_la_bolsa) s
    LEFT JOIN cultivos.cultivos cu ON cu.id = s.llave AND s.rol <> 'costos_agricolas_por_distribuir'
    LEFT JOIN empresas.localidades lo ON lo.id = s.llave AND s.rol = 'costos_agricolas_por_distribuir'
   WHERE s.monto <> 0
$$;
