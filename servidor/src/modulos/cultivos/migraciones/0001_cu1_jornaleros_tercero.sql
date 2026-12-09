ALTER TABLE "cultivos"."jornaleros" ADD COLUMN "tercero_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."jornaleros" ADD CONSTRAINT "jornaleros_tercero_id_terceros_id_fk" FOREIGN KEY ("tercero_id") REFERENCES "terceros"."terceros"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jornaleros_empresa_activo_idx" ON "cultivos"."jornaleros" USING btree ("empresa_id","activo");--> statement-breakpoint
CREATE INDEX "jornaleros_tercero_idx" ON "cultivos"."jornaleros" USING btree ("tercero_id") WHERE "cultivos"."jornaleros"."tercero_id" is not null;