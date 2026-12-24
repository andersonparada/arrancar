ALTER TABLE "bancos"."movimientos" ADD COLUMN "tercero_id" uuid;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD COLUMN "tercero_id" uuid;--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD CONSTRAINT "movimientos_tercero_id_terceros_id_fk" FOREIGN KEY ("tercero_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_tercero_id_terceros_id_fk" FOREIGN KEY ("tercero_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movimientos_tercero_idx" ON "bancos"."movimientos" USING btree ("empresa_id","tercero_id","fecha") WHERE "bancos"."movimientos"."tercero_id" is not null;--> statement-breakpoint
CREATE INDEX "solicitudes_tercero_idx" ON "bancos"."solicitudes" USING btree ("empresa_id","tercero_id") WHERE "bancos"."solicitudes"."tercero_id" is not null;--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD CONSTRAINT "movimientos_tercero_solo_suelto" CHECK ("bancos"."movimientos"."tercero_id" is null
        or ("bancos"."movimientos"."transferencia_id" is null and not "bancos"."movimientos"."saldo_inicial" and "bancos"."movimientos"."parte_de_apertura" is null));--> statement-breakpoint
ALTER TABLE "bancos"."solicitudes" ADD CONSTRAINT "solicitudes_tercero_segun_tipo" CHECK ("bancos"."solicitudes"."tercero_id" is null or "bancos"."solicitudes"."tipo" <> 'transferencia');