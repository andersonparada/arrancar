-- Los renglones de las cosechas vigentes de un ciclo (a costo, no las de formación a valor de referencia) con lo que el
-- cierre necesita para liquidar: el valor de referencia copiado (cantidad por precio, en centavos), los costos de venta
-- y el costo provisional con que entraron. Se lee sin el alcance de bodegas de quien cierra (como `valor_cosechado_del_ciclo`).
CREATE OR REPLACE FUNCTION cultivos.renglones_para_cierre(ciclo uuid)
RETURNS TABLE (
  cosecha_id uuid, documento_de_inventario_id uuid, fecha date, renglon_id uuid, movimiento_id uuid,
  articulo_id uuid, papel text, valor_centavos bigint, costos_de_venta_pct numeric, costo_centavos bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT c.id, c.documento_de_inventario_id, c.fecha, r.id, r.movimiento_id, r.articulo_id, r.papel,
         CASE WHEN r.precio_de_referencia IS NULL THEN NULL
              ELSE round(r.cantidad * r.precio_de_referencia * 100)::bigint END,
         r.costos_de_venta_estimados,
         round(r.costo * 100)::bigint
    FROM cultivos.cosechas c
    JOIN cultivos.renglones_de_cosecha r ON r.cosecha_id = c.id AND r.empresa_id = c.empresa_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND c.valuacion = 'costo'
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
   ORDER BY c.fecha, c.numero, r.creado_en, r.id
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.renglones_para_cierre(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.renglones_para_cierre(uuid) TO arrancar_app;
