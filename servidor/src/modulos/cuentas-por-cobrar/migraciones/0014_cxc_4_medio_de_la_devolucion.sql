-- CXC-4: cada devolución dice con qué medio se entregó el dinero. Las que ya existen se rellenan con el tipo de su
-- movimiento de Bancos y, sin movimiento, como efectivo (así se contaban): no cambia ningún saldo. Corre como el dueño.
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD COLUMN "medio" text;--> statement-breakpoint
UPDATE "cuentas_por_cobrar"."devoluciones" d
   SET "medio" = CASE WHEN m."tipo" = 'cheque' THEN 'cheque' ELSE 'nota_de_debito' END
  FROM "bancos"."movimientos" m
 WHERE m."id" = d."movimiento_id";--> statement-breakpoint
UPDATE "cuentas_por_cobrar"."devoluciones" SET "medio" = 'efectivo' WHERE "medio" IS NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ALTER COLUMN "medio" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD COLUMN "referencia" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD COLUMN "recibido_por" text;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD COLUMN "autorizacion_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_autorizacion_fk" FOREIGN KEY ("autorizacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."autorizaciones_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "devoluciones_fecha_idx" ON "cuentas_por_cobrar"."devoluciones" USING btree ("empresa_id","fecha");--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_medio_valido" CHECK ("cuentas_por_cobrar"."devoluciones"."medio" in ('efectivo', 'cheque', 'nota_de_debito', 'transferencia', 'tarjeta'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_movimiento_del_medio" CHECK ("cuentas_por_cobrar"."devoluciones"."movimiento_id" is null or "cuentas_por_cobrar"."devoluciones"."medio" in ('cheque', 'nota_de_debito'));--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_nota_con_movimiento" CHECK ("cuentas_por_cobrar"."devoluciones"."medio" <> 'nota_de_debito' or "cuentas_por_cobrar"."devoluciones"."movimiento_id" is not null);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_referencia_sin_movimiento" CHECK ("cuentas_por_cobrar"."devoluciones"."movimiento_id" is not null or "cuentas_por_cobrar"."devoluciones"."medio" = 'efectivo' or "cuentas_por_cobrar"."devoluciones"."referencia" is not null);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_referencia_larga" CHECK ("cuentas_por_cobrar"."devoluciones"."referencia" is null or char_length(btrim("cuentas_por_cobrar"."devoluciones"."referencia")) between 1 and 100);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."devoluciones" ADD CONSTRAINT "devoluciones_recibido_por_largo" CHECK ("cuentas_por_cobrar"."devoluciones"."recibido_por" is null or char_length(btrim("cuentas_por_cobrar"."devoluciones"."recibido_por")) between 1 and 150);--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD COLUMN "autorizacion_de_anulacion_id" uuid;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_autorizacion_de_anulacion_fk" FOREIGN KEY ("autorizacion_de_anulacion_id","empresa_id") REFERENCES "cuentas_por_cobrar"."autorizaciones_de_caja"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_cobrar"."cobros" ADD CONSTRAINT "cobros_autorizacion_solo_al_anular" CHECK ("cuentas_por_cobrar"."cobros"."autorizacion_de_anulacion_id" is null or "cuentas_por_cobrar"."cobros"."estado" = 'anulado');