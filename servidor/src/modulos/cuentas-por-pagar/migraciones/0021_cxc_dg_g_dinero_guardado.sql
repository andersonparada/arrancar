ALTER TABLE "cuentas_por_pagar"."pagos" DROP CONSTRAINT "pagos_retiro_de_su_forma";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD COLUMN "del_dinero_guardado" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD COLUMN "clave_de_idempotencia" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD COLUMN "hash_del_contenido" text;--> statement-breakpoint
CREATE UNIQUE INDEX "pagos_idempotencia_unica" ON "cuentas_por_pagar"."pagos" USING btree ("empresa_id","clave_de_idempotencia") WHERE "cuentas_por_pagar"."pagos"."clave_de_idempotencia" is not null;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_id_empresa_unico" UNIQUE("id","empresa_id");--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_idempotencia_completa" CHECK (("cuentas_por_pagar"."pagos"."clave_de_idempotencia" is null) = ("cuentas_por_pagar"."pagos"."hash_del_contenido" is null));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_guardado_con_clave" CHECK (not "cuentas_por_pagar"."pagos"."del_dinero_guardado" or "cuentas_por_pagar"."pagos"."clave_de_idempotencia" is not null);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_retiro_de_su_forma" CHECK (num_nonnulls("cuentas_por_pagar"."pagos"."retiro_id") + "cuentas_por_pagar"."pagos"."del_dinero_guardado"::int = case when "cuentas_por_pagar"."pagos"."forma" = 'efectivo' then 1 else 0 end);