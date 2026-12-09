ALTER TABLE "libro_de_compras"."conceptos_de_gasto" ADD COLUMN "no_asignable_a_produccion" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "libro_de_compras"."conceptos_de_gasto" SET "no_asignable_a_produccion" = true WHERE lower(btrim("nombre")) = 'intereses y recargos a proveedores';
