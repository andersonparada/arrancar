-- GAN-11: lecturas de los reportes de cabezas (`diseno-ganaderia.md` §13 y §22.4). Como `animales_del_hato` (GAN-12), corren
-- como el dueño, con `search_path` vacío, y la empresa sale de `app.empresa_id` (la fija la unidad de trabajo). No limitan por
-- finca: la RLS de `animales` mira la finca donde está el animal HOY y un reporte a una fecha pasada necesita la de ese día.
-- Quien las llama deja solo las fincas que el operador ve (con la RLS de `empresas.localidades`).

-- Lo que el hato tenía al final de `p_fecha`: por finca, potrero, especie, categoría, propósito y propiedad de ese día.
CREATE OR REPLACE FUNCTION ganaderia.hato_en_fecha(p_fecha date)
RETURNS TABLE (
  localidad_id uuid, parcela_id uuid, especie text, categoria text, proposito text, propiedad text,
  porcentaje_propio numeric, cabezas integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT u.localidad_id, u.parcela_id, a.especie, c.categoria, c.proposito, p.propiedad, p.porcentaje_propio,
         count(*)::int
    FROM ganaderia.animales a
    JOIN ganaderia.categorias_de_animales c ON c.animal_id = a.id AND c.empresa_id = a.empresa_id
     AND c.desde <= p_fecha AND (c.hasta IS NULL OR c.hasta >= p_fecha)
    JOIN ganaderia.ubicaciones u ON u.animal_id = a.id AND u.empresa_id = a.empresa_id
     AND u.desde <= p_fecha AND (u.hasta IS NULL OR u.hasta >= p_fecha)
    JOIN ganaderia.propiedades_de_animales p ON p.animal_id = a.id AND p.empresa_id = a.empresa_id
     AND p.desde <= p_fecha AND (p.hasta IS NULL OR p.hasta >= p_fecha)
    LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.fecha_de_alta <= p_fecha AND (b.id IS NULL OR b.fecha > p_fecha)
   GROUP BY 1, 2, 3, 4, 5, 6, 7
$$;--> statement-breakpoint

-- Los movimientos de cabezas entre `p_desde` y `p_hasta` (incluidos), por día, finca, especie, categoría y propiedad.
-- `tipo`: la clase de alta (`nacimiento`, `compra`, `otra_alta`), el tipo de baja (`venta`, `muerte`, `robo`, `extravio`,
-- `consumo_interno`, `donacion`, `devolucion_al_propietario`) o un cambio (`traslado`, `cambio_de_propiedad`,
-- `reclasificacion`) con su lado: `_sale` es el estado del día anterior y `_entra`, el del día del cambio. Un día que cambia
-- más de una cosa de un animal (categoría y finca, por ejemplo) es una sola salida y una sola entrada, con el tipo más
-- fuerte (traslado, luego propiedad, luego categoría), así el inicial más los movimientos da el final en cada finca.
CREATE OR REPLACE FUNCTION ganaderia.movimientos_del_hato(p_desde date, p_hasta date)
RETURNS TABLE (
  tipo text, fecha date, localidad_id uuid, especie text, categoria text, propiedad text, causa text, cabezas integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH vida AS (
    SELECT a.id, a.empresa_id, a.especie, a.origen, a.fecha_de_alta AS alta, b.fecha AS fecha_baja, b.tipo AS tipo_baja,
           b.causa
      FROM ganaderia.animales a
      LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
     WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  ), estado AS (
    -- el estado de cada animal el día `d` (categoría, propiedad y finca vigentes ese día)
    SELECT v.id AS animal_id, d.d, c.categoria, p.propiedad, u.localidad_id
      FROM vida v
      CROSS JOIN LATERAL (
        SELECT x.d FROM (
          SELECT v.alta AS d
          UNION SELECT v.fecha_baja
          UNION SELECT c0.desde FROM ganaderia.categorias_de_animales c0 WHERE c0.animal_id = v.id
          UNION SELECT c0.desde - 1 FROM ganaderia.categorias_de_animales c0 WHERE c0.animal_id = v.id
          UNION SELECT u0.desde FROM ganaderia.ubicaciones u0 WHERE u0.animal_id = v.id
          UNION SELECT u0.desde - 1 FROM ganaderia.ubicaciones u0 WHERE u0.animal_id = v.id
          UNION SELECT p0.desde FROM ganaderia.propiedades_de_animales p0 WHERE p0.animal_id = v.id
          UNION SELECT p0.desde - 1 FROM ganaderia.propiedades_de_animales p0 WHERE p0.animal_id = v.id
        ) x WHERE x.d IS NOT NULL AND x.d BETWEEN v.alta AND coalesce(v.fecha_baja, p_hasta)
      ) d
      JOIN ganaderia.categorias_de_animales c ON c.animal_id = v.id AND c.desde <= d.d AND (c.hasta IS NULL OR c.hasta >= d.d)
      JOIN ganaderia.propiedades_de_animales p ON p.animal_id = v.id AND p.desde <= d.d AND (p.hasta IS NULL OR p.hasta >= d.d)
      JOIN ganaderia.ubicaciones u ON u.animal_id = v.id AND u.desde <= d.d AND (u.hasta IS NULL OR u.hasta >= d.d)
     WHERE d.d >= p_desde - 1 AND d.d <= p_hasta
  ), cambios AS (
    SELECT n.animal_id, n.d AS dia, v.especie,
           a.categoria AS cat_a, a.propiedad AS pro_a, a.localidad_id AS loc_a,
           n.categoria AS cat_n, n.propiedad AS pro_n, n.localidad_id AS loc_n
      FROM estado n
      JOIN vida v ON v.id = n.animal_id
      JOIN estado a ON a.animal_id = n.animal_id AND a.d = n.d - 1
     WHERE n.d > v.alta AND n.d BETWEEN p_desde AND p_hasta AND (v.fecha_baja IS NULL OR n.d <= v.fecha_baja)
       AND (a.categoria, a.propiedad, a.localidad_id) IS DISTINCT FROM (n.categoria, n.propiedad, n.localidad_id)
  ), eventos AS (
    SELECT CASE v.origen WHEN 'nacimiento' THEN 'nacimiento' WHEN 'compra' THEN 'compra' ELSE 'otra_alta' END AS tipo,
           v.alta AS fecha, e.localidad_id, v.especie, e.categoria, e.propiedad, NULL::text AS causa
      FROM vida v JOIN estado e ON e.animal_id = v.id AND e.d = v.alta
     WHERE v.alta BETWEEN p_desde AND p_hasta
    UNION ALL
    SELECT v.tipo_baja, v.fecha_baja, e.localidad_id, v.especie, e.categoria, e.propiedad, v.causa
      FROM vida v JOIN estado e ON e.animal_id = v.id AND e.d = v.fecha_baja
     WHERE v.fecha_baja BETWEEN p_desde AND p_hasta
    UNION ALL
    SELECT CASE WHEN loc_a <> loc_n THEN 'traslado_sale' WHEN pro_a <> pro_n THEN 'cambio_de_propiedad_sale'
                ELSE 'reclasificacion_sale' END,
           dia, loc_a, especie, cat_a, pro_a, NULL FROM cambios
    UNION ALL
    SELECT CASE WHEN loc_a <> loc_n THEN 'traslado_entra' WHEN pro_a <> pro_n THEN 'cambio_de_propiedad_entra'
                ELSE 'reclasificacion_entra' END,
           dia, loc_n, especie, cat_n, pro_n, NULL FROM cambios
  )
  SELECT e.tipo, e.fecha, e.localidad_id, e.especie, e.categoria, e.propiedad, e.causa, count(*)::int
    FROM eventos e
   GROUP BY 1, 2, 3, 4, 5, 6, 7
$$;--> statement-breakpoint

-- El ganado de otros (de tercero o en sociedad) entre `p_desde` y `p_hasta`: por finca y propietario, las cabezas que
-- estuvieron y las cabezas-día (cada día que cada cabeza estuvo en el hato de esa finca con esa propiedad, para cobrar pastaje).
CREATE OR REPLACE FUNCTION ganaderia.ganado_ajeno(p_desde date, p_hasta date)
RETURNS TABLE (
  localidad_id uuid, propietario_id uuid, propietario text, propiedad text, porcentaje_propio numeric,
  cabezas integer, cabezas_dia bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.localidad_id, t.propietario_id, t.propietario, t.propiedad, t.porcentaje_propio,
         count(DISTINCT t.animal_id)::int, sum(t.dias)::bigint
    FROM (
      SELECT a.id AS animal_id, u.localidad_id, p.propietario_id, p.propietario, p.propiedad, p.porcentaje_propio,
             greatest(0, least(p_hasta, coalesce(b.fecha - 1, p_hasta), coalesce(u.hasta, p_hasta), coalesce(p.hasta, p_hasta))
                         - greatest(p_desde, a.fecha_de_alta, u.desde, p.desde) + 1) AS dias
        FROM ganaderia.animales a
        JOIN ganaderia.propiedades_de_animales p ON p.animal_id = a.id AND p.empresa_id = a.empresa_id
         AND p.propiedad <> 'propio'
        JOIN ganaderia.ubicaciones u ON u.animal_id = a.id AND u.empresa_id = a.empresa_id
        LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
       WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    ) t
   WHERE t.dias > 0
   GROUP BY 1, 2, 3, 4, 5
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION ganaderia.hato_en_fecha(date) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.movimientos_del_hato(date, date) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.ganado_ajeno(date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.hato_en_fecha(date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.movimientos_del_hato(date, date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.ganado_ajeno(date, date) TO arrancar_app;
