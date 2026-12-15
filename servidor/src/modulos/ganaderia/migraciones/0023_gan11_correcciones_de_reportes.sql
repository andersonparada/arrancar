-- GAN-11 (correcciones de la revisión): tres lecturas históricas más (y `ganado_ajeno` de 0021, que aquí se vuelve a definir por
-- animal y tramo), como las de 0021 (corren como el dueño, con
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

-- Las hembras que estuvieron en el hato en algún día del período (vendidas o muertas después también), con la categoría, el
-- propósito y la propiedad que tenían al final del período o el día de su baja y su historia reproductiva hasta `p_hasta`
-- (servicios, diagnósticos, partos vigentes y lactancias), para los indicadores de ese período y no los de hoy.
-- Cada dato trae la finca a la que se atribuye, para que el reporte por finca no cuente dos veces a la hembra trasladada:
-- los días van por tramo de ubicación (`tramos`: finca y días; cuenta el día de entrada y no el de salida, así el traslado
-- no se cuenta dos veces) y cada servicio, diagnóstico y parto, por la finca donde estaba ese día (`localidadId`, nula si
-- no tenía ubicación).
-- Quedan fuera las de propósito engorde, descarte o trabajo y las de pastaje (`de_tercero`): su reproducción no es de la empresa.
DROP FUNCTION IF EXISTS ganaderia.historia_reproductiva(date, date);--> statement-breakpoint
CREATE FUNCTION ganaderia.historia_reproductiva(p_desde date, p_hasta date)
RETURNS TABLE (
  hembra_id uuid, especie text, categoria text, proposito text, propiedad text, fecha_de_nacimiento text,
  tramos jsonb, servicios jsonb, diagnosticos jsonb, partos jsonb, lactancias jsonb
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

-- Los animales que estaban en el hato al final de `p_corte` y tienen fecha de nacimiento, con la categoría y el propósito de
-- ese día y los partos vigentes que ya tenían: con ellos la revisión del cierre de la carga avisa de la categoría que no
-- corresponde a la edad (§8). De todas las fincas, no solo las que ve quien cierra. Trae el arete, la finca de ese día y si
-- la fecha de nacimiento es estimada (con ella se aplica el doble de tolerancia).
CREATE OR REPLACE FUNCTION ganaderia.animales_del_corte(p_corte date)
RETURNS TABLE (
  arete text, localidad_id uuid, especie text, sexo text, castrado boolean, proposito text, fecha_de_nacimiento text,
  nacimiento_estimado boolean, categoria text, partos integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.arete, u.localidad_id, a.especie, a.sexo, a.castrado, c.proposito, a.fecha_de_nacimiento::text,
         a.nacimiento_estimado, c.categoria,
         (SELECT count(*)::int FROM ganaderia.partos pa
           WHERE pa.madre_id = a.id AND pa.empresa_id = a.empresa_id AND pa.estado = 'vigente'
             AND pa.tipo <> 'aborto' AND pa.fecha <= p_corte)
    FROM ganaderia.animales a
    JOIN ganaderia.categorias_de_animales c ON c.animal_id = a.id AND c.empresa_id = a.empresa_id
     AND c.desde <= p_corte AND (c.hasta IS NULL OR c.hasta >= p_corte)
    JOIN ganaderia.ubicaciones u ON u.animal_id = a.id AND u.empresa_id = a.empresa_id
     AND u.desde <= p_corte AND (u.hasta IS NULL OR u.hasta >= p_corte)
    LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.fecha_de_nacimiento IS NOT NULL
     AND a.fecha_de_alta <= p_corte AND (b.id IS NULL OR b.fecha > p_corte)
$$;--> statement-breakpoint

-- El ganado de otros (de tercero o en sociedad) entre `p_desde` y `p_hasta`, por animal y tramo (finca, propietario,
-- propiedad y categoría que no cambian dentro del tramo), con los días que cuentan para cobrar el pastaje: cuenta el día de
-- entrada y no el de salida (la baja cuenta hasta el día anterior; en un traslado, el día del cambio es de la finca nueva).
-- `entrada` y `salida` son las del tramo completo (no recortadas al período): `salida` es el primer día que ya no está, o
-- nula si sigue. Quien la llama deja las fincas que el operador ve y agrupa por propietario.
DROP FUNCTION IF EXISTS ganaderia.ganado_ajeno(date, date);--> statement-breakpoint
CREATE FUNCTION ganaderia.ganado_ajeno(p_desde date, p_hasta date)
RETURNS TABLE (
  animal_id uuid, arete text, especie text, categoria text, localidad_id uuid, propietario_id uuid, propietario text,
  propiedad text, porcentaje_propio numeric, entrada date, salida date, dias integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.animal_id, t.arete, t.especie, t.categoria, t.localidad_id, t.propietario_id, t.propietario, t.propiedad,
         t.porcentaje_propio, t.entrada, t.ultimo + 1, t.dias
    FROM (
      SELECT a.id AS animal_id, a.arete, a.especie, c.categoria, u.localidad_id, p.propietario_id, p.propietario,
             p.propiedad, p.porcentaje_propio,
             greatest(a.fecha_de_alta, u.desde, p.desde) AS entrada,
             least(u.hasta, p.hasta, b.fecha - 1) AS ultimo,
             (least(p_hasta, coalesce(b.fecha - 1, p_hasta), coalesce(u.hasta, p_hasta), coalesce(p.hasta, p_hasta),
                    coalesce(c.hasta, p_hasta))
              - greatest(p_desde, a.fecha_de_alta, u.desde, p.desde, c.desde) + 1) AS dias
        FROM ganaderia.animales a
        JOIN ganaderia.propiedades_de_animales p ON p.animal_id = a.id AND p.empresa_id = a.empresa_id
         AND p.propiedad <> 'propio'
        JOIN ganaderia.ubicaciones u ON u.animal_id = a.id AND u.empresa_id = a.empresa_id
        JOIN ganaderia.categorias_de_animales c ON c.animal_id = a.id AND c.empresa_id = a.empresa_id
        LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
       WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
    ) t
   WHERE t.dias > 0
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION ganaderia.hato_por_potrero_en_fecha(date) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.animales_del_corte(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.hato_por_potrero_en_fecha(date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.animales_del_corte(date) TO arrancar_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.ganado_ajeno(date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.ganado_ajeno(date, date) TO arrancar_app;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.historia_reproductiva(date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.historia_reproductiva(date, date) TO arrancar_app;
