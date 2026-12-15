-- CU-7e: lo cosechado de cada coproducto del ciclo, en la unidad base de su artículo, para contar su producción
-- esperada pendiente en equivalentes del principal. Se lee sin el alcance de bodegas de quien registra la cosecha
-- (como `cosechado_del_ciclo`), acotado a la empresa activa y a las cosechas vigentes.
CREATE OR REPLACE FUNCTION cultivos.cosechado_de_coproductos_del_ciclo(ciclo uuid)
RETURNS TABLE (articulo_id uuid, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.articulo_id, sum(r.cantidad)::numeric(14,4)
    FROM cultivos.renglones_de_cosecha r
    JOIN cultivos.cosechas c ON c.id = r.cosecha_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND r.papel = 'coproducto'
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY r.articulo_id
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cosechado_de_coproductos_del_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cosechado_de_coproductos_del_ciclo(uuid) TO arrancar_app;
