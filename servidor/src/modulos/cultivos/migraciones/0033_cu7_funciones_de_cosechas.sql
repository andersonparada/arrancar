-- CU-7: lo que Cultivos lee de las cosechas de un ciclo sin el alcance de bodegas de quien registra o divide. Tres
-- funciones de solo lectura, acotadas a la empresa activa y a las cosechas vigentes; solo `arrancar_app` las ejecuta.
--
-- 1) Lo cosechado del producto principal, en la unidad base: la base del costo provisional (§3.6, punto 2). Lo decide el
--    papel del renglón, no `cuenta_en_produccion` (que queda para el rendimiento): respuesta del 2026-12-14.
CREATE OR REPLACE FUNCTION cultivos.cosechado_del_ciclo(ciclo uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(r.cantidad), 0)::numeric(14,4) FROM cultivos.renglones_de_cosecha r
   JOIN cultivos.cosechas c ON c.id = r.cosecha_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND r.papel = 'principal'
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cosechado_del_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cosechado_del_ciclo(uuid) TO arrancar_app;--> statement-breakpoint
-- 2) El valor acumulado de lo cosechado (cantidad por precio de referencia copiado, de todos los renglones) y la parte
--    de los subproductos, en centavos: contra eso se mide el aviso `subproducto_importante`.
CREATE OR REPLACE FUNCTION cultivos.valor_cosechado_del_ciclo(ciclo uuid)
RETURNS TABLE (total_centavos bigint, subproductos_centavos bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(round(r.cantidad * r.precio_de_referencia * 100)), 0)::bigint,
         coalesce(sum(round(r.cantidad * r.precio_de_referencia * 100)) FILTER (WHERE r.papel = 'subproducto'), 0)::bigint
    FROM cultivos.renglones_de_cosecha r
    JOIN cultivos.cosechas c ON c.id = r.cosecha_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND r.precio_de_referencia IS NOT NULL
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.valor_cosechado_del_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.valor_cosechado_del_ciclo(uuid) TO arrancar_app;--> statement-breakpoint
-- 3) Si el ciclo tiene alguna cosecha vigente, aunque su costo sea cero (no deje fila en el auxiliar): dividir un ciclo
--    con cosechas no se permite (§22.3).
CREATE OR REPLACE FUNCTION cultivos.ciclo_con_cosechas(ciclo uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM cultivos.cosechas c
     WHERE c.ciclo_id = ciclo AND c.estado = 'vigente'
       AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  )
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.ciclo_con_cosechas(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.ciclo_con_cosechas(uuid) TO arrancar_app;
