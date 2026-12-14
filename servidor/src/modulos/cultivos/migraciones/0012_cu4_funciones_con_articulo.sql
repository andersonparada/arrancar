-- CU-4: `aplicaciones_de_movimientos` también devuelve el artículo del renglón, para que `insumos_recalculados` lleve el
-- tipo de inventario (Contabilidad acredita el inventario de ese tipo, `diseno-cultivos.md` §9.3). Sigue sin devolver montos.
DROP FUNCTION IF EXISTS cultivos.aplicaciones_de_movimientos(uuid[]);--> statement-breakpoint
CREATE FUNCTION cultivos.aplicaciones_de_movimientos(ids uuid[])
RETURNS TABLE (
  movimiento_id uuid, articulo_id uuid, aplicacion_id uuid, ciclo_id uuid, localidad_id uuid, cultivo_id uuid,
  clase_de_ciclo text, estado_del_ciclo text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.movimiento_id, r.articulo_id, a.id, a.ciclo_id, a.localidad_id, c.cultivo_id, c.clase, c.estado
    FROM cultivos.renglones_de_aplicacion r
    JOIN cultivos.aplicaciones a ON a.id = r.aplicacion_id AND a.empresa_id = r.empresa_id
    JOIN cultivos.ciclos c ON c.id = a.ciclo_id AND c.empresa_id = a.empresa_id
   WHERE r.movimiento_id = ANY (ids)
     AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.estado = 'vigente'
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.aplicaciones_de_movimientos(uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.aplicaciones_de_movimientos(uuid[]) TO arrancar_app;
