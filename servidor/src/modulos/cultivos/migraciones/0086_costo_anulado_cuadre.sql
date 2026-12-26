-- COSTO-ANULADO: el Mayor tiene una asignación, depreciación o reparto anulado hasta la fecha de su anulación, así que
-- el auxiliar de la bolsa también: cuenta en los cortes anteriores a ella. Lo anterior al inicio de la empresa sigue
-- contando solo si está vigente.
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
         WHERE a.empresa_id = (SELECT id FROM empresa) AND a.ciclo_id IS NULL AND a.fecha <= p_fecha
           AND (a.estado = 'vigente'
                OR (a.fecha_de_anulacion > p_fecha AND a.fecha >= coalesce((SELECT dia FROM inicio), a.fecha)))
        UNION ALL
        SELECT d.localidad_id, d.monto FROM cultivos.cargos_por_depreciacion d
         WHERE d.empresa_id = (SELECT id FROM empresa) AND d.ciclo_id IS NULL AND d.fecha <= p_fecha
           AND (d.estado = 'vigente'
                OR (d.fecha_de_anulacion > p_fecha AND d.fecha >= coalesce((SELECT dia FROM inicio), d.fecha)))
        UNION ALL
        SELECT p.localidad_id, CASE WHEN p.tipo = 'reversa' THEN -1 ELSE 1 END * (p.salarial + p.cargas - p.liberaciones)
          FROM cultivos.costos_de_planilla p
         WHERE p.empresa_id = (SELECT id FROM empresa) AND p.ciclo_id IS NULL AND p.fecha <= p_fecha
        UNION ALL
        SELECT r.localidad_id, -r.monto FROM cultivos.repartos r
         WHERE r.empresa_id = (SELECT id FROM empresa) AND r.fecha <= p_fecha
           AND (r.estado = 'vigente'
                OR (r.fecha_de_anulacion > p_fecha AND r.fecha >= coalesce((SELECT dia FROM inicio), r.fecha)))
      ) m
     GROUP BY m.localidad_id
  )
  SELECT s.rol, s.llave, coalesce(cu.nombre, lo.nombre, '') AS etiqueta, s.monto AS monto_centavos
    FROM (SELECT * FROM de_ciclos UNION ALL SELECT * FROM de_la_bolsa) s
    LEFT JOIN cultivos.cultivos cu ON cu.id = s.llave AND s.rol <> 'costos_agricolas_por_distribuir'
    LEFT JOIN empresas.localidades lo ON lo.id = s.llave AND s.rol = 'costos_agricolas_por_distribuir'
   WHERE s.monto <> 0
$$;
