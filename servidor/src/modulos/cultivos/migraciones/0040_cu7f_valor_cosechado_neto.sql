-- CU-7f (hallazgo 2 de la revisión de CU-7c, NIIF para las Pymes 13.10): el valor cosechado del ciclo con que se mide el
-- aviso `subproducto_importante` pasa a valor neto: cantidad por precio de referencia copiado menos los costos de venta
-- estimados copiados de cada renglón (nulo cuenta como 0 %). Cambia solo la función; no recalcula nada guardado.
CREATE OR REPLACE FUNCTION cultivos.valor_cosechado_del_ciclo(ciclo uuid)
RETURNS TABLE (total_centavos bigint, subproductos_centavos bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(round(r.cantidad * r.precio_de_referencia * (100 - coalesce(r.costos_de_venta_estimados, 0)))), 0)::bigint,
         coalesce(sum(round(r.cantidad * r.precio_de_referencia * (100 - coalesce(r.costos_de_venta_estimados, 0))))
                  FILTER (WHERE r.papel = 'subproducto'), 0)::bigint
    FROM cultivos.renglones_de_cosecha r
    JOIN cultivos.cosechas c ON c.id = r.cosecha_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND r.precio_de_referencia IS NOT NULL
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;
