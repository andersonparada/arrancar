-- INV-10, PARA REVISION DE SEGURIDAD: un movimiento en una bodega con inventario fisico en curso (que bloquea la bodega)
-- se rechaza, aunque quien lo registra no vea esa bodega (por ejemplo, el destino de un traslado sin transito, o un
-- usuario sin asignacion de bodegas que igual escribe en ella). La RLS de alcance ocultaria el conteo y el bloqueo no
-- se aplicaria. Esta funcion solo dice si la bodega esta en conteo que la bloquea (si/no): ni numero, ni participantes,
-- ni lineas. Solo mira la empresa activa (app.empresa_id, nunca un parametro) y corre con los permisos del dueño de la
-- tabla (la RLS de alcance no la alcanza).
CREATE FUNCTION inventarios.bodega_en_conteo(p_bodega uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, inventarios
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM inventarios.conteos c
     WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND c.bodega_id = p_bodega
       AND c.estado = 'en_curso'
       AND c.bloquea_la_bodega
  );
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION inventarios.bodega_en_conteo(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.bodega_en_conteo(uuid) TO arrancar_app;
