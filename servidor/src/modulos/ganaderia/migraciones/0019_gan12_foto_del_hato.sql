-- GAN-12 (revisión): la foto del sistema de un conteo no depende de quién lo cierra. La RLS de `animales` limita por la
-- finca donde está el animal hoy, así que un encargado de la finca A no veía los animales que salieron de A después de la
-- fecha del conteo. Esta función corre como el dueño, con `search_path` vacío; la empresa sale de `app.empresa_id` (la
-- fija la unidad de trabajo) y la finca (`p_finca`) es la del conteo, que quien llama ya vio con su RLS. Devuelve los animales que
-- estaban en esa finca al final de `p_fecha` (`diseno-ganaderia.md` §3.12 y «GAN-12 hecho»).
CREATE OR REPLACE FUNCTION ganaderia.animales_del_hato(p_finca uuid, p_fecha date)
RETURNS TABLE (
  animal_id uuid, arete text, diio text, nombre text, especie text, categoria text, propiedad text, parcela_id uuid
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.id, a.arete, a.diio, a.nombre, a.especie, c.categoria, p.propiedad, u.parcela_id
    FROM ganaderia.animales a
    JOIN ganaderia.categorias_de_animales c ON c.animal_id = a.id AND c.empresa_id = a.empresa_id
     AND c.desde <= p_fecha AND (c.hasta IS NULL OR c.hasta >= p_fecha)
    JOIN ganaderia.ubicaciones u ON u.animal_id = a.id AND u.empresa_id = a.empresa_id
     AND u.localidad_id = p_finca AND u.desde <= p_fecha AND (u.hasta IS NULL OR u.hasta >= p_fecha)
    JOIN ganaderia.propiedades_de_animales p ON p.animal_id = a.id AND p.empresa_id = a.empresa_id
     AND p.desde <= p_fecha AND (p.hasta IS NULL OR p.hasta >= p_fecha)
    LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.fecha_de_alta <= p_fecha AND (b.id IS NULL OR b.fecha > p_fecha)
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.animales_del_hato(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.animales_del_hato(uuid, date) TO arrancar_app;
