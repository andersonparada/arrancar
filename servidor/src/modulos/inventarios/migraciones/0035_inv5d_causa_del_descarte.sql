ALTER TABLE "inventarios"."descartes_de_lineas" ADD COLUMN "causa" text;--> statement-breakpoint
CREATE INDEX "descartes_de_lineas_recientes_idx" ON "inventarios"."descartes_de_lineas" USING btree ("empresa_id","creado_en","id") WHERE "inventarios"."descartes_de_lineas"."vigente";--> statement-breakpoint
ALTER TABLE "inventarios"."descartes_de_lineas" ADD CONSTRAINT "descartes_de_lineas_causa_valida" CHECK ("inventarios"."descartes_de_lineas"."causa" is null or "inventarios"."descartes_de_lineas"."causa" in ('saldos_iniciales', 'gasto'));--> statement-breakpoint
ALTER TABLE "inventarios"."descartes_de_lineas" ADD CONSTRAINT "descartes_de_lineas_causa_con_marca" CHECK ("inventarios"."descartes_de_lineas"."causa" is null or "inventarios"."descartes_de_lineas"."quito_la_marca");--> statement-breakpoint
-- La causa ya decidió una partida: para corregirla se devuelve la línea a la bandeja y se descarta otra vez.
CREATE TRIGGER descartes_de_lineas_fijos BEFORE UPDATE ON "inventarios"."descartes_de_lineas"
FOR EACH ROW EXECUTE FUNCTION core.proteger_columnas('empresa_id', 'documento_de_compra_id', 'linea_de_documento_id', 'motivo', 'causa', 'quito_la_marca', 'fecha', 'estaba_en_el_puente');
