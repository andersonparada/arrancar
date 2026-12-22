-- El tipo se congela en el movimiento (CT-INV, D-3): los existentes toman el del artículo de hoy.
ALTER TABLE "inventarios"."movimientos" ADD COLUMN "tipo_de_inventario" text;--> statement-breakpoint
UPDATE "inventarios"."movimientos" m SET "tipo_de_inventario" = a."tipo_de_inventario" FROM "inventarios"."articulos" a WHERE a."id" = m."articulo_id" AND a."empresa_id" = m."empresa_id";--> statement-breakpoint
ALTER TABLE "inventarios"."movimientos" ALTER COLUMN "tipo_de_inventario" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "inventarios"."movimientos" ADD CONSTRAINT "movimientos_tipo_de_inventario" CHECK ("inventarios"."movimientos"."tipo_de_inventario" in ('mercaderia', 'materia_prima', 'suministros', 'producto_en_proceso', 'producto_terminado', 'repuestos', 'empaques'));--> statement-breakpoint
CREATE TRIGGER movimientos_tipo_fijo BEFORE UPDATE ON "inventarios"."movimientos"
FOR EACH ROW EXECUTE FUNCTION core.proteger_columnas('tipo_de_inventario');
