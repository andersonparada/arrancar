-- GAN-11 (correcciones de la revisión): tres lecturas históricas más, como las de 0021 (corren como el dueño, con
-- `search_path` vacío; la empresa sale de `app.empresa_id`; no limitan por finca, porque la RLS de `animales` mira la finca
-- del animal HOY y un reporte a una fecha pasada necesita la de ese día). Quien las llama deja las fincas que el operador ve.

-- Lo que el hato tenía por potrero al final de `p_fecha`, con el peso promedio del último pesaje (hasta esa fecha) de los
-- animales que se pesaron; los que nunca se pesaron salen en su propia fila sin peso (la carga usa entonces el peso típico).
CREATE OR REPLACE FUNCTION ganaderia.hato_por_potrero_en_fecha(p_fecha date)
RETURNS TABLE (localidad_id uuid, parcela_id uuid, especie text, categoria text, cabezas integer, peso_kg numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.localidad_id, t.parcela_id, t.especie, t.categoria, count(*)::int, avg(t.peso)
    FROM (
      SELECT u.localidad_id, u.parcela_id, a.especie, c.categoria,
             (SELECT pe.peso_kg FROM ganaderia.pesajes pe
               WHERE pe.animal_id = a.id AND pe.empresa_id = a.empresa_id AND pe.fecha <= p_fecha
               ORDER BY pe.fecha DESC LIMIT 1) AS peso
        FROM ganaderia.animales a
        JOIN ganaderia.categorias_de_animales c ON c.animal_id = a.id AND c.empresa_id = a.empresa_id
         AND c.desde <= p_fecha AND (c.hasta IS NULL OR c.hasta >= p_fecha)
        JOIN ganaderia.ubicaciones u ON u.animal_id = a.id AND u.empresa_id = a.empresa_id
         AND u.desde <= p_fecha AND (u.hasta IS NULL OR u.hasta >= p_fecha)
        LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
       WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
         AND u.parcela_id IS NOT NULL
         AND a.fecha_de_alta <= p_fecha AND (b.id IS NULL OR b.fecha > p_fecha)
    ) t
   GROUP BY t.localidad_id, t.parcela_id, t.especie, t.categoria, (t.peso IS NOT NULL)
$$;--> statement-breakpoint

-- Las hembras que estuvieron en el hato en algún día del período (vendidas o muertas después también), con la categoría que
-- tenían al final del período o el día de su baja, las fincas donde estuvieron en él y su historia reproductiva hasta `p_hasta`
-- (servicios, diagnósticos, partos vigentes y lactancias), para los indicadores de ese período y no los de hoy.
CREATE OR REPLACE FUNCTION ganaderia.historia_reproductiva(p_desde date, p_hasta date)
RETURNS TABLE (
  hembra_id uuid, especie text, categoria text, fecha_de_nacimiento text, localidad_ids uuid[],
  servicios jsonb, diagnosticos jsonb, partos jsonb, lactancias jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.id, a.especie, c.categoria, a.fecha_de_nacimiento::text,
         (SELECT array_agg(DISTINCT u.localidad_id) FROM ganaderia.ubicaciones u
           WHERE u.animal_id = a.id AND u.empresa_id = a.empresa_id
             AND u.desde <= p_hasta AND (u.hasta IS NULL OR u.hasta >= p_desde)),
         coalesce((SELECT jsonb_agg(s.fecha::text ORDER BY s.fecha) FROM ganaderia.servicios s
                    WHERE s.hembra_id = a.id AND s.empresa_id = a.empresa_id AND s.fecha <= p_hasta), '[]'::jsonb),
         coalesce((SELECT jsonb_agg(jsonb_build_object('fecha', d.fecha::text, 'resultado', d.resultado,
                                                       'diasDeGestacion', d.dias_de_gestacion) ORDER BY d.fecha)
                     FROM ganaderia.diagnosticos d
                    WHERE d.hembra_id = a.id AND d.empresa_id = a.empresa_id AND d.fecha <= p_hasta), '[]'::jsonb),
         coalesce((SELECT jsonb_agg(jsonb_build_object('fecha', pa.fecha::text, 'tipo', pa.tipo,
                                                       'criasVivas', pa.crias_vivas) ORDER BY pa.fecha)
                     FROM ganaderia.partos pa
                    WHERE pa.madre_id = a.id AND pa.empresa_id = a.empresa_id AND pa.estado = 'vigente'
                      AND pa.fecha <= p_hasta), '[]'::jsonb),
         coalesce((SELECT jsonb_agg(jsonb_build_object('desde', l.desde::text, 'hasta', l.hasta::text) ORDER BY l.desde)
                     FROM ganaderia.lactancias l
                    WHERE l.hembra_id = a.id AND l.empresa_id = a.empresa_id AND l.desde <= p_hasta), '[]'::jsonb)
    FROM ganaderia.animales a
    LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
    JOIN ganaderia.categorias_de_animales c ON c.animal_id = a.id AND c.empresa_id = a.empresa_id
     AND c.desde <= least(p_hasta, coalesce(b.fecha, p_hasta))
     AND (c.hasta IS NULL OR c.hasta >= least(p_hasta, coalesce(b.fecha, p_hasta)))
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.sexo = 'hembra' AND a.fecha_de_alta <= p_hasta AND (b.id IS NULL OR b.fecha >= p_desde)
$$;--> statement-breakpoint

-- Los animales que estaban en el hato al final de `p_corte` y tienen fecha de nacimiento, con la categoría y el propósito de
-- ese día y los partos vigentes que ya tenían: con ellos la revisión del cierre de la carga avisa de la categoría que no
-- corresponde a la edad (§8). De todas las fincas, no solo las que ve quien cierra.
CREATE OR REPLACE FUNCTION ganaderia.animales_del_corte(p_corte date)
RETURNS TABLE (
  especie text, sexo text, castrado boolean, proposito text, fecha_de_nacimiento text, categoria text, partos integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.especie, a.sexo, a.castrado, c.proposito, a.fecha_de_nacimiento::text, c.categoria,
         (SELECT count(*)::int FROM ganaderia.partos pa
           WHERE pa.madre_id = a.id AND pa.empresa_id = a.empresa_id AND pa.estado = 'vigente'
             AND pa.tipo <> 'aborto' AND pa.fecha <= p_corte)
    FROM ganaderia.animales a
    JOIN ganaderia.categorias_de_animales c ON c.animal_id = a.id AND c.empresa_id = a.empresa_id
     AND c.desde <= p_corte AND (c.hasta IS NULL OR c.hasta >= p_corte)
    LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.fecha_de_nacimiento IS NOT NULL
     AND a.fecha_de_alta <= p_corte AND (b.id IS NULL OR b.fecha > p_corte)
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION ganaderia.hato_por_potrero_en_fecha(date) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.historia_reproductiva(date, date) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.animales_del_corte(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.hato_por_potrero_en_fecha(date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.historia_reproductiva(date, date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.animales_del_corte(date) TO arrancar_app;
