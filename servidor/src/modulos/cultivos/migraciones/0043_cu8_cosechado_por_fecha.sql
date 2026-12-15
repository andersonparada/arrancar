-- Lo cosechado de un artículo en un ciclo, día por día, para repartir el porcentaje de la renta entre los contratos
-- según su vigencia al cerrar el ciclo (§5.11 y la respuesta del 2026-12-15). Igual que `cosechado_del_articulo`, se
-- lee sin el alcance de bodegas de quien cierra y solo de la empresa activa.
CREATE OR REPLACE FUNCTION cultivos.cosechado_del_articulo_por_fecha(ciclo uuid, articulo uuid)
RETURNS TABLE (fecha date, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT c.fecha, sum(r.cantidad)
    FROM cultivos.cosechas c
    JOIN cultivos.renglones_de_cosecha r ON r.cosecha_id = c.id AND r.empresa_id = c.empresa_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND r.articulo_id = articulo
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY c.fecha
   ORDER BY c.fecha
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cosechado_del_articulo_por_fecha(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cosechado_del_articulo_por_fecha(uuid, uuid) TO arrancar_app;
