ALTER TABLE "cultivos"."perdidas" ADD COLUMN "archivo_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas" ADD COLUMN "archivo_sha256" char(64);--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas" ADD CONSTRAINT "perdidas_archivo_fk" FOREIGN KEY ("archivo_id","empresa_id") REFERENCES "core"."archivos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "perdidas_archivo_unico" ON "cultivos"."perdidas" USING btree ("archivo_id") WHERE "cultivos"."perdidas"."archivo_id" is not null;--> statement-breakpoint
ALTER TABLE "cultivos"."perdidas" ADD CONSTRAINT "perdidas_acta_completa" CHECK (("cultivos"."perdidas"."archivo_id" is null) = ("cultivos"."perdidas"."archivo_sha256" is null));