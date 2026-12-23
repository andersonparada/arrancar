-- Lo que la fórmula anterior anotó sin que hubiera una nota (residual mayor que el valor en libros). Nunca llevó partida.
UPDATE "activos_fijos"."tramos" SET "exceso_de_nota_de_credito" = 0
 WHERE "libro" = 'contable' AND "causa" <> 'costo_posterior' AND "exceso_de_nota_de_credito" <> 0;--> statement-breakpoint
ALTER TABLE "activos_fijos"."divisiones" DROP CONSTRAINT "divisiones_acumuladas";--> statement-breakpoint
DROP INDEX "activos_fijos"."tramos_mejora_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "tramos_mejora_libro_unico" ON "activos_fijos"."tramos" USING btree ("mejora_id","libro") WHERE "activos_fijos"."tramos"."mejora_id" is not null;--> statement-breakpoint
CREATE INDEX "tramos_exceso_contable_idx" ON "activos_fijos"."tramos" USING btree ("empresa_id","activo_id") WHERE "activos_fijos"."tramos"."libro" = 'contable' and "activos_fijos"."tramos"."exceso_de_nota_de_credito" > 0;--> statement-breakpoint
ALTER TABLE "activos_fijos"."divisiones" ADD CONSTRAINT "divisiones_acumuladas" CHECK ("activos_fijos"."divisiones"."acumulada_contable_separada" <= "activos_fijos"."divisiones"."costo_separado");--> statement-breakpoint
ALTER TABLE "activos_fijos"."tramos" ADD CONSTRAINT "tramos_exceso_contable" CHECK ("activos_fijos"."tramos"."libro" <> 'contable' or "activos_fijos"."tramos"."exceso_de_nota_de_credito" = 0
        or ("activos_fijos"."tramos"."causa" = 'costo_posterior' and "activos_fijos"."tramos"."por_depreciar" = 0));