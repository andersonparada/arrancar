-- Multimoneda en Bancos (MM-B1). Todo lo existente queda en quetzales: moneda GTQ, tipo 1, equivalente = monto y sin diferencial.
ALTER TABLE "bancos"."cuentas_bancarias" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD COLUMN "tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD COLUMN "monto_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD COLUMN "fecha_del_tipo_de_cambio" date;--> statement-breakpoint
ALTER TABLE "bancos"."desglose_de_movimientos" ADD COLUMN "monto_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD COLUMN "moneda_origen" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD COLUMN "moneda_destino" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD COLUMN "monto_destino" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD COLUMN "diferencial_en_quetzales" numeric(14, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
UPDATE "bancos"."movimientos" SET "monto_en_quetzales" = "monto";--> statement-breakpoint
UPDATE "bancos"."desglose_de_movimientos" SET "monto_en_quetzales" = "monto";--> statement-breakpoint
UPDATE "bancos"."transferencias" SET "monto_destino" = "monto";--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ALTER COLUMN "monto_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."desglose_de_movimientos" ALTER COLUMN "monto_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ALTER COLUMN "monto_destino" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."cuentas_bancarias" ADD CONSTRAINT "cuentas_bancarias_id_moneda_unico" UNIQUE("id","moneda");--> statement-breakpoint
CREATE INDEX "cuentas_bancarias_moneda_idx" ON "bancos"."cuentas_bancarias" USING btree ("empresa_id","moneda");--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD CONSTRAINT "movimientos_cuenta_y_moneda_fk" FOREIGN KEY ("cuenta_bancaria_id","moneda") REFERENCES "bancos"."cuentas_bancarias"("id","moneda") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD CONSTRAINT "transferencias_origen_y_moneda_fk" FOREIGN KEY ("cuenta_origen_id","moneda_origen") REFERENCES "bancos"."cuentas_bancarias"("id","moneda") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD CONSTRAINT "transferencias_destino_y_moneda_fk" FOREIGN KEY ("cuenta_destino_id","moneda_destino") REFERENCES "bancos"."cuentas_bancarias"("id","moneda") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD CONSTRAINT "movimientos_quetzales_sin_cambio" CHECK ("bancos"."movimientos"."moneda" <> 'GTQ' or ("bancos"."movimientos"."tipo_de_cambio" = 1 and "bancos"."movimientos"."monto_en_quetzales" = "bancos"."movimientos"."monto" and "bancos"."movimientos"."fecha_del_tipo_de_cambio" is null));--> statement-breakpoint
ALTER TABLE "bancos"."movimientos" ADD CONSTRAINT "movimientos_tipo_y_equivalente_positivos" CHECK ("bancos"."movimientos"."tipo_de_cambio" > 0 and "bancos"."movimientos"."monto_en_quetzales" > 0);--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD CONSTRAINT "transferencias_misma_moneda" CHECK ("bancos"."transferencias"."moneda_origen" <> "bancos"."transferencias"."moneda_destino" or ("bancos"."transferencias"."monto_destino" = "bancos"."transferencias"."monto" and "bancos"."transferencias"."diferencial_en_quetzales" = 0));--> statement-breakpoint
ALTER TABLE "bancos"."transferencias" ADD CONSTRAINT "transferencias_monto_destino_positivo" CHECK ("bancos"."transferencias"."monto_destino" > 0);--> statement-breakpoint
-- Compatibilidad con quien aún no escribe los equivalentes (hasta MM-B2): en quetzales, o entre cuentas de la misma moneda, el
-- equivalente es el monto (el mismo relleno de arriba). En moneda extranjera no se adivina: sin el equivalente, el insert falla.
CREATE FUNCTION "bancos"."completar_equivalentes_de_quetzales"() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF TG_TABLE_NAME = 'movimientos' THEN
    IF NEW.monto_en_quetzales IS NULL AND NEW.moneda = 'GTQ' THEN NEW.monto_en_quetzales := NEW.monto; END IF;
  ELSIF TG_TABLE_NAME = 'transferencias' THEN
    IF NEW.monto_destino IS NULL AND NEW.moneda_origen = NEW.moneda_destino THEN NEW.monto_destino := NEW.monto; END IF;
  ELSIF NEW.monto_en_quetzales IS NULL THEN
    SELECT CASE WHEN m.moneda = 'GTQ' THEN NEW.monto END INTO NEW.monto_en_quetzales
      FROM "bancos"."movimientos" m WHERE m.id = NEW.movimiento_id;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "movimientos_completar_equivalentes" BEFORE INSERT ON "bancos"."movimientos"
  FOR EACH ROW EXECUTE FUNCTION "bancos"."completar_equivalentes_de_quetzales"();--> statement-breakpoint
CREATE TRIGGER "transferencias_completar_equivalentes" BEFORE INSERT ON "bancos"."transferencias"
  FOR EACH ROW EXECUTE FUNCTION "bancos"."completar_equivalentes_de_quetzales"();--> statement-breakpoint
CREATE TRIGGER "desglose_de_movimientos_completar_equivalentes" BEFORE INSERT ON "bancos"."desglose_de_movimientos"
  FOR EACH ROW EXECUTE FUNCTION "bancos"."completar_equivalentes_de_quetzales"();
