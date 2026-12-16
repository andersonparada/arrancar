-- CU-7: las calidades (coproductos que cuentan en la producción, §22.4) se suman con el principal. Lo cosechado del
-- principal para el costo provisional incluye a sus calidades, y lo cosechado de coproductos deja fuera a las calidades,
-- porque su producción esperada va en la del ciclo y no en `cultivos.producciones_esperadas`.
CREATE OR REPLACE FUNCTION cultivos.cosechado_del_ciclo(ciclo uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(r.cantidad), 0)::numeric(14,4) FROM cultivos.renglones_de_cosecha r
   JOIN cultivos.cosechas c ON c.id = r.cosecha_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente'
     AND (r.papel = 'principal' OR (r.papel = 'coproducto' AND r.cuenta_en_produccion))
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION cultivos.cosechado_de_coproductos_del_ciclo(ciclo uuid)
RETURNS TABLE (articulo_id uuid, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.articulo_id, sum(r.cantidad)::numeric(14,4)
    FROM cultivos.renglones_de_cosecha r
    JOIN cultivos.cosechas c ON c.id = r.cosecha_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND r.papel = 'coproducto' AND NOT r.cuenta_en_produccion
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   GROUP BY r.articulo_id
$$;
