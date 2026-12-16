-- Lo cosechado de un artículo en un ciclo, para el tope de la renta en porcentaje (§5.11 y dictamen del contador, punto 3).
-- Se lee sin el alcance de bodegas de quien devenga la renta (como `ciclo_con_cosechas`). Nulo si el ciclo no tiene
-- ninguna cosecha vigente; cero si tiene cosechas pero no de ese artículo.
CREATE OR REPLACE FUNCTION cultivos.cosechado_del_articulo(ciclo uuid, articulo uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE WHEN count(c.id) = 0 THEN NULL
              ELSE coalesce(sum(r.cantidad) FILTER (WHERE r.articulo_id = articulo), 0) END
    FROM cultivos.cosechas c
    LEFT JOIN cultivos.renglones_de_cosecha r ON r.cosecha_id = c.id AND r.empresa_id = c.empresa_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente'
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cosechado_del_articulo(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cosechado_del_articulo(uuid, uuid) TO arrancar_app;
