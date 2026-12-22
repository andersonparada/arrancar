-- CU-9: carga inicial de Cultivos (`diseno-cultivos.md` §8, §4.3, S-1).
--
-- Dos funciones `security definer`, acotadas a `app.empresa_id`, con `search_path` vacío y solo para `arrancar_app`:
-- quien abre la contabilidad o cambia la fecha de inicio de la empresa puede no ver todas las localidades, y una apertura
-- o una validación que lea con la RLS de localidad quedaría corta sin avisar.

-- Los saldos de los auxiliares de Cultivos a una fecha, en centavos: el cultivo en proceso y las plantaciones en formación por
-- cultivo (suma del auxiliar de costos de sus ciclos) y la bolsa común por localidad (lo asignado y cargado sin ciclo menos
-- lo repartido). Positivo = deudor. Es la respuesta de `contabilidad.saldos_de_auxiliares`.
CREATE OR REPLACE FUNCTION cultivos.saldos_de_auxiliares(p_fecha date)
RETURNS TABLE (rol text, llave uuid, etiqueta text, monto_centavos bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH empresa AS (
    SELECT nullif(current_setting('app.empresa_id', true), '')::uuid AS id
  ),
  de_ciclos AS (
    SELECT CASE WHEN c.clase = 'formacion' THEN 'plantaciones_en_formacion' ELSE 'cultivos_en_proceso' END AS rol,
           c.cultivo_id AS llave,
           sum(round(k.monto * 100))::bigint AS monto
      FROM cultivos.costos_del_ciclo k
      JOIN cultivos.ciclos c ON c.id = k.ciclo_id AND c.empresa_id = k.empresa_id
     WHERE k.empresa_id = (SELECT id FROM empresa) AND k.fecha <= p_fecha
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
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.saldos_de_auxiliares(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.saldos_de_auxiliares(date) TO arrancar_app;--> statement-breakpoint

-- Cuántos ciclos de la empresa tienen un saldo inicial con corte igual o posterior a la fecha (la fecha de inicio nueva).
CREATE OR REPLACE FUNCTION cultivos.ciclos_con_corte_desde(p_fecha date)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::integer FROM cultivos.ciclos c
   WHERE c.saldo_inicial_en >= p_fecha
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.ciclos_con_corte_desde(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.ciclos_con_corte_desde(date) TO arrancar_app;
