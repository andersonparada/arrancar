ALTER TABLE "inventarios"."ajustes" DROP CONSTRAINT "ajustes_origen";--> statement-breakpoint
CREATE INDEX "ajustes_perdidas_por_aprobar_idx" ON "inventarios"."ajustes" USING btree ("empresa_id","bodega_id") WHERE "inventarios"."ajustes"."origen" = 'produccion' and "inventarios"."ajustes"."estado" = 'por_aprobar';--> statement-breakpoint
ALTER TABLE "inventarios"."ajustes" ADD CONSTRAINT "ajustes_origen" CHECK ("inventarios"."ajustes"."origen" in ('manual', 'conteo', 'venta_anulada', 'produccion'));
--> statement-breakpoint
-- PRO-0b, PARA REVISION DE SEGURIDAD (H-2): lo que apartan las perdidas de produccion por aprobar. El recalculo del
-- kardex recorre todas las bodegas y los ajustes tienen alcance por bodega: una consulta normal no veria lo apartado en
-- una bodega ajena y la proteccion fallaria en silencio. No devuelve montos ni nombres. Solo mira la empresa activa
-- (app.empresa_id, nunca un parametro), filtrada en cada tabla; sin la variable no devuelve nada.
CREATE FUNCTION inventarios.cantidades_apartadas(p_articulos uuid[])
RETURNS TABLE (ajuste_id uuid, bodega_id uuid, articulo_id uuid, lote_id uuid, fecha date, cantidad numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, inventarios, pg_temp
AS $$
  SELECT a.id, a.bodega_id, l.articulo_id, l.lote_id, a.fecha, -l.cantidad
    FROM inventarios.ajustes a
    JOIN inventarios.lineas_de_ajuste l ON l.ajuste_id = a.id AND l.empresa_id = a.empresa_id
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.origen = 'produccion'
     AND a.estado = 'por_aprobar'
     AND l.articulo_id = ANY (p_articulos)
     AND l.cantidad < 0;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION inventarios.cantidades_apartadas(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.cantidades_apartadas(uuid[]) TO arrancar_app;
