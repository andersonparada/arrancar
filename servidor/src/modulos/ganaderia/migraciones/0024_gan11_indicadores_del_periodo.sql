-- `historia_reproductiva` agrega `localidad_al_cierre`: la finca donde está la hembra el último día del período (nula si ya
-- no estaba en el hato). Con ella los indicadores cuentan las vacas vacías con más de X días en la finca donde están.
-- Lo demás queda igual: sigue trayendo toda la historia de servicios, diagnósticos y partos hasta el fin del período, y los
-- indicadores del hato eligen en el servidor qué eventos son del período.
DROP FUNCTION IF EXISTS ganaderia.historia_reproductiva(date, date);--> statement-breakpoint
CREATE FUNCTION ganaderia.historia_reproductiva(p_desde date, p_hasta date)
RETURNS TABLE (
  hembra_id uuid, especie text, categoria text, proposito text, propiedad text, fecha_de_nacimiento text,
  tramos jsonb, localidad_al_cierre uuid, servicios jsonb, diagnosticos jsonb, partos jsonb, lactancias jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.id, a.especie, c.categoria, c.proposito, pr.propiedad, a.fecha_de_nacimiento::text,
         coalesce((SELECT jsonb_agg(jsonb_build_object('localidadId', t.localidad_id, 'dias', t.dias))
                     FROM (SELECT u.localidad_id,
                                  sum(least(p_hasta, coalesce(b.fecha - 1, p_hasta), coalesce(u.hasta, p_hasta))
                                      - greatest(p_desde, a.fecha_de_alta, u.desde) + 1)::int AS dias
                             FROM ganaderia.ubicaciones u
                            WHERE u.animal_id = a.id AND u.empresa_id = a.empresa_id
                              AND least(p_hasta, coalesce(b.fecha - 1, p_hasta), coalesce(u.hasta, p_hasta))
                                  >= greatest(p_desde, a.fecha_de_alta, u.desde)
                            GROUP BY u.localidad_id) t), '[]'::jsonb),
         (SELECT u.localidad_id FROM ganaderia.ubicaciones u
           WHERE u.animal_id = a.id AND u.empresa_id = a.empresa_id AND (b.id IS NULL OR b.fecha > p_hasta)
             AND u.desde <= p_hasta AND (u.hasta IS NULL OR u.hasta >= p_hasta) LIMIT 1),
         coalesce((SELECT jsonb_agg(jsonb_build_object('fecha', s.fecha::text, 'localidadId', (
                           SELECT u.localidad_id FROM ganaderia.ubicaciones u
                            WHERE u.animal_id = a.id AND u.empresa_id = a.empresa_id
                              AND u.desde <= s.fecha AND (u.hasta IS NULL OR u.hasta >= s.fecha) LIMIT 1)) ORDER BY s.fecha)
                     FROM ganaderia.servicios s
                    WHERE s.hembra_id = a.id AND s.empresa_id = a.empresa_id AND s.fecha <= p_hasta), '[]'::jsonb),
         coalesce((SELECT jsonb_agg(jsonb_build_object('fecha', d.fecha::text, 'resultado', d.resultado,
                                                       'diasDeGestacion', d.dias_de_gestacion, 'localidadId', (
                           SELECT u.localidad_id FROM ganaderia.ubicaciones u
                            WHERE u.animal_id = a.id AND u.empresa_id = a.empresa_id
                              AND u.desde <= d.fecha AND (u.hasta IS NULL OR u.hasta >= d.fecha) LIMIT 1)) ORDER BY d.fecha)
                     FROM ganaderia.diagnosticos d
                    WHERE d.hembra_id = a.id AND d.empresa_id = a.empresa_id AND d.fecha <= p_hasta), '[]'::jsonb),
         coalesce((SELECT jsonb_agg(jsonb_build_object('fecha', pa.fecha::text, 'tipo', pa.tipo,
                                                       'criasVivas', pa.crias_vivas, 'localidadId', (
                           SELECT u.localidad_id FROM ganaderia.ubicaciones u
                            WHERE u.animal_id = a.id AND u.empresa_id = a.empresa_id
                              AND u.desde <= pa.fecha AND (u.hasta IS NULL OR u.hasta >= pa.fecha) LIMIT 1)) ORDER BY pa.fecha)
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
    JOIN ganaderia.propiedades_de_animales pr ON pr.animal_id = a.id AND pr.empresa_id = a.empresa_id
     AND pr.desde <= least(p_hasta, coalesce(b.fecha, p_hasta))
     AND (pr.hasta IS NULL OR pr.hasta >= least(p_hasta, coalesce(b.fecha, p_hasta)))
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.sexo = 'hembra' AND a.fecha_de_alta <= p_hasta AND (b.id IS NULL OR b.fecha >= p_desde)
     AND c.proposito NOT IN ('engorde', 'descarte', 'trabajo') AND pr.propiedad <> 'de_tercero'
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.historia_reproductiva(date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.historia_reproductiva(date, date) TO arrancar_app;
