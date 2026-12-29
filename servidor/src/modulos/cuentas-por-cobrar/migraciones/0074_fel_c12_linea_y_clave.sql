ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ADD COLUMN "linea_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ADD COLUMN "clave_de_idempotencia" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ADD COLUMN "hash_del_contenido" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."notas_de_venta" ADD CONSTRAINT "notas_de_venta_linea_fk" FOREIGN KEY ("linea_id","venta_id","empresa_id") REFERENCES "cuentas_por_cobrar"."lineas_de_venta"("id","venta_id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notas_de_venta_clave_unica" ON "cuentas_por_cobrar"."notas_de_venta" USING btree ("empresa_id","clave_de_idempotencia");