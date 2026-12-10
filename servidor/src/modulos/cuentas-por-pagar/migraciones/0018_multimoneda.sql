ALTER TABLE "cuentas_por_pagar"."ajustes_de_saldo" DROP CONSTRAINT "ajustes_documento_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" DROP CONSTRAINT "aplicaciones_nota_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" DROP CONSTRAINT "aplicaciones_cargo_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" DROP CONSTRAINT "aplicaciones_de_pagos_pago_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" DROP CONSTRAINT "aplicaciones_de_pagos_cargo_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_reintegros" DROP CONSTRAINT "aplicaciones_de_reintegros_nota_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."contrasena_documentos" DROP CONSTRAINT "contrasena_documentos_contrasena_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."contrasena_documentos" DROP CONSTRAINT "contrasena_documentos_documento_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."ajustes_de_saldo" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."ajustes_de_saldo" ADD COLUMN "tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."ajustes_de_saldo" ADD COLUMN "monto_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" ADD COLUMN "tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" ADD COLUMN "monto_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ADD COLUMN "monto_pagado" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ADD COLUMN "monto_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_reintegros" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."contrasena_documentos" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."contrasenas" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD COLUMN "tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD COLUMN "fecha_del_tipo_de_cambio" date;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD COLUMN "total_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD COLUMN "retenciones_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD COLUMN "moneda_de_los_cargos" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD COLUMN "tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD COLUMN "tipo_de_referencia" numeric(16, 8);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD COLUMN "monto_en_quetzales" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."reintegros" ADD COLUMN "moneda" char(3) DEFAULT 'GTQ' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."reintegros" ADD COLUMN "tipo_de_cambio" numeric(16, 8) DEFAULT '1' NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."reintegros" ADD COLUMN "monto_en_quetzales" numeric(14, 2);--> statement-breakpoint
UPDATE "cuentas_por_pagar"."ajustes_de_saldo" SET "monto_en_quetzales" = "monto";--> statement-breakpoint
UPDATE "cuentas_por_pagar"."aplicaciones_de_notas" SET "monto_en_quetzales" = "monto";--> statement-breakpoint
UPDATE "cuentas_por_pagar"."aplicaciones_de_pagos" SET "monto_pagado" = "monto";--> statement-breakpoint
UPDATE "cuentas_por_pagar"."aplicaciones_de_pagos" SET "monto_en_quetzales" = "monto";--> statement-breakpoint
UPDATE "cuentas_por_pagar"."documentos" SET "total_en_quetzales" = "total";--> statement-breakpoint
UPDATE "cuentas_por_pagar"."documentos" SET "retenciones_en_quetzales" = "retenciones";--> statement-breakpoint
UPDATE "cuentas_por_pagar"."pagos" SET "monto_en_quetzales" = "monto";--> statement-breakpoint
UPDATE "cuentas_por_pagar"."reintegros" SET "monto_en_quetzales" = "monto";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."ajustes_de_saldo" ALTER COLUMN "monto_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" ALTER COLUMN "monto_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ALTER COLUMN "monto_pagado" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ALTER COLUMN "monto_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ALTER COLUMN "total_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ALTER COLUMN "retenciones_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ALTER COLUMN "monto_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."reintegros" ALTER COLUMN "monto_en_quetzales" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."contrasenas" ADD CONSTRAINT "contrasenas_id_moneda_unico" UNIQUE("id","empresa_id","proveedor_id","moneda");--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_id_moneda_unico" UNIQUE("id","empresa_id","proveedor_id","moneda");--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_id_moneda_de_cargos_unico" UNIQUE("id","empresa_id","proveedor_id","moneda_de_los_cargos");--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."ajustes_de_saldo" ADD CONSTRAINT "ajustes_documento_fk" FOREIGN KEY ("documento_id","empresa_id","proveedor_id","moneda") REFERENCES "cuentas_por_pagar"."documentos"("id","empresa_id","proveedor_id","moneda") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" ADD CONSTRAINT "aplicaciones_nota_fk" FOREIGN KEY ("nota_id","empresa_id","proveedor_id","moneda") REFERENCES "cuentas_por_pagar"."documentos"("id","empresa_id","proveedor_id","moneda") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" ADD CONSTRAINT "aplicaciones_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","proveedor_id","moneda") REFERENCES "cuentas_por_pagar"."documentos"("id","empresa_id","proveedor_id","moneda") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ADD CONSTRAINT "aplicaciones_de_pagos_pago_fk" FOREIGN KEY ("pago_id","empresa_id","proveedor_id","moneda") REFERENCES "cuentas_por_pagar"."pagos"("id","empresa_id","proveedor_id","moneda_de_los_cargos") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ADD CONSTRAINT "aplicaciones_de_pagos_cargo_fk" FOREIGN KEY ("cargo_id","empresa_id","proveedor_id","moneda") REFERENCES "cuentas_por_pagar"."documentos"("id","empresa_id","proveedor_id","moneda") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Se rehace la llave de la contraseña para que siga después de las del pago y el cargo (PostgreSQL las revisa en el orden de su creación y las pruebas esperan ese orden en los mensajes).
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" DROP CONSTRAINT "aplicaciones_de_pagos_en_la_contrasena_fk";--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ADD CONSTRAINT "aplicaciones_de_pagos_en_la_contrasena_fk" FOREIGN KEY ("contrasena_id","cargo_id") REFERENCES "cuentas_por_pagar"."contrasena_documentos"("contrasena_id","documento_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_reintegros" ADD CONSTRAINT "aplicaciones_de_reintegros_nota_fk" FOREIGN KEY ("nota_id","empresa_id","proveedor_id","moneda") REFERENCES "cuentas_por_pagar"."documentos"("id","empresa_id","proveedor_id","moneda") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."contrasena_documentos" ADD CONSTRAINT "contrasena_documentos_contrasena_fk" FOREIGN KEY ("contrasena_id","empresa_id","proveedor_id","moneda") REFERENCES "cuentas_por_pagar"."contrasenas"("id","empresa_id","proveedor_id","moneda") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."contrasena_documentos" ADD CONSTRAINT "contrasena_documentos_documento_fk" FOREIGN KEY ("documento_id","empresa_id","proveedor_id","moneda") REFERENCES "cuentas_por_pagar"."documentos"("id","empresa_id","proveedor_id","moneda") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_moneda_de_los_cargos_monedas_codigo_fk" FOREIGN KEY ("moneda_de_los_cargos") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."reintegros" ADD CONSTRAINT "reintegros_moneda_monedas_codigo_fk" FOREIGN KEY ("moneda") REFERENCES "core"."monedas"("codigo") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "documentos_moneda_idx" ON "cuentas_por_pagar"."documentos" USING btree ("empresa_id","moneda");--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."ajustes_de_saldo" ADD CONSTRAINT "ajustes_quetzales_sin_cambio" CHECK ("cuentas_por_pagar"."ajustes_de_saldo"."moneda" <> 'GTQ' or ("cuentas_por_pagar"."ajustes_de_saldo"."tipo_de_cambio" = 1 and "cuentas_por_pagar"."ajustes_de_saldo"."monto_en_quetzales" = "cuentas_por_pagar"."ajustes_de_saldo"."monto"));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_notas" ADD CONSTRAINT "aplicaciones_de_notas_quetzales_sin_cambio" CHECK ("cuentas_por_pagar"."aplicaciones_de_notas"."moneda" <> 'GTQ' or ("cuentas_por_pagar"."aplicaciones_de_notas"."tipo_de_cambio" = 1 and "cuentas_por_pagar"."aplicaciones_de_notas"."monto_en_quetzales" = "cuentas_por_pagar"."aplicaciones_de_notas"."monto"));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."aplicaciones_de_pagos" ADD CONSTRAINT "aplicaciones_de_pagos_montos_convertidos_positivos" CHECK ("cuentas_por_pagar"."aplicaciones_de_pagos"."monto_pagado" > 0 and "cuentas_por_pagar"."aplicaciones_de_pagos"."monto_en_quetzales" > 0);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_tipo_de_cambio_positivo" CHECK ("cuentas_por_pagar"."documentos"."tipo_de_cambio" > 0);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_quetzales_sin_cambio" CHECK ("cuentas_por_pagar"."documentos"."moneda" <> 'GTQ' or ("cuentas_por_pagar"."documentos"."tipo_de_cambio" = 1 and "cuentas_por_pagar"."documentos"."total_en_quetzales" = "cuentas_por_pagar"."documentos"."total" and "cuentas_por_pagar"."documentos"."retenciones_en_quetzales" = "cuentas_por_pagar"."documentos"."retenciones"));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."documentos" ADD CONSTRAINT "documentos_extranjera_con_fecha_de_tipo" CHECK ("cuentas_por_pagar"."documentos"."moneda" = 'GTQ' or "cuentas_por_pagar"."documentos"."fecha_del_tipo_de_cambio" is not null);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_tipo_de_cambio_positivo" CHECK ("cuentas_por_pagar"."pagos"."tipo_de_cambio" > 0);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_tipo_de_referencia_positivo" CHECK ("cuentas_por_pagar"."pagos"."tipo_de_referencia" is null or "cuentas_por_pagar"."pagos"."tipo_de_referencia" > 0);--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_monedas_cruzadas_solo_con_movimiento" CHECK ("cuentas_por_pagar"."pagos"."moneda" = "cuentas_por_pagar"."pagos"."moneda_de_los_cargos" or "cuentas_por_pagar"."pagos"."forma" in ('cheque', 'nota_de_debito', 'tarjeta'));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_quetzales_sin_cambio" CHECK ("cuentas_por_pagar"."pagos"."moneda" <> 'GTQ' or "cuentas_por_pagar"."pagos"."moneda_de_los_cargos" <> 'GTQ' or ("cuentas_por_pagar"."pagos"."tipo_de_cambio" = 1 and "cuentas_por_pagar"."pagos"."monto_en_quetzales" = "cuentas_por_pagar"."pagos"."monto"));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."pagos" ADD CONSTRAINT "pagos_efectivo_en_quetzales" CHECK ("cuentas_por_pagar"."pagos"."forma" <> 'efectivo' or ("cuentas_por_pagar"."pagos"."moneda" = 'GTQ' and "cuentas_por_pagar"."pagos"."moneda_de_los_cargos" = 'GTQ'));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."reintegros" ADD CONSTRAINT "reintegros_quetzales_sin_cambio" CHECK ("cuentas_por_pagar"."reintegros"."moneda" <> 'GTQ' or ("cuentas_por_pagar"."reintegros"."tipo_de_cambio" = 1 and "cuentas_por_pagar"."reintegros"."monto_en_quetzales" = "cuentas_por_pagar"."reintegros"."monto"));
--> statement-breakpoint
-- Quien escribe una fila en quetzales no tiene que repetir su equivalente (§6.5: «relleno = montos»): el disparador lo
-- completa con el mismo monto cuando la moneda es GTQ. En moneda extranjera nada se supone: sin el equivalente, la fila
-- no entra (NOT NULL). Al cambiar el total o las retenciones de un documento en GTQ sin tocar el equivalente, lo sigue.
-- El dominio de MM-C2 y MM-C3 los escribe siempre.
CREATE FUNCTION "cuentas_por_pagar"."completar_equivalentes_en_quetzales"() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, cuentas_por_pagar
AS $$
BEGIN
  IF NEW.moneda <> 'GTQ' THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'documentos' AND TG_OP = 'UPDATE' THEN
    IF NEW.total_en_quetzales IS NOT DISTINCT FROM OLD.total_en_quetzales THEN
      NEW.total_en_quetzales := NEW.total;
    END IF;
    IF NEW.retenciones_en_quetzales IS NOT DISTINCT FROM OLD.retenciones_en_quetzales THEN
      NEW.retenciones_en_quetzales := NEW.retenciones;
    END IF;
  ELSIF TG_TABLE_NAME = 'documentos' THEN
    NEW.total_en_quetzales := COALESCE(NEW.total_en_quetzales, NEW.total);
    NEW.retenciones_en_quetzales := COALESCE(NEW.retenciones_en_quetzales, NEW.retenciones);
  ELSIF TG_TABLE_NAME = 'aplicaciones_de_pagos' THEN
    NEW.monto_pagado := COALESCE(NEW.monto_pagado, NEW.monto);
    NEW.monto_en_quetzales := COALESCE(NEW.monto_en_quetzales, NEW.monto);
  ELSIF TG_TABLE_NAME = 'pagos' THEN
    IF NEW.moneda_de_los_cargos = 'GTQ' THEN
      NEW.monto_en_quetzales := COALESCE(NEW.monto_en_quetzales, NEW.monto);
    END IF;
  ELSE
    NEW.monto_en_quetzales := COALESCE(NEW.monto_en_quetzales, NEW.monto);
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "completar_equivalentes_en_quetzales" BEFORE INSERT OR UPDATE OF "total", "retenciones" ON "cuentas_por_pagar"."documentos" FOR EACH ROW EXECUTE FUNCTION "cuentas_por_pagar"."completar_equivalentes_en_quetzales"();
--> statement-breakpoint
CREATE TRIGGER "completar_equivalentes_en_quetzales" BEFORE INSERT ON "cuentas_por_pagar"."aplicaciones_de_notas" FOR EACH ROW EXECUTE FUNCTION "cuentas_por_pagar"."completar_equivalentes_en_quetzales"();
--> statement-breakpoint
CREATE TRIGGER "completar_equivalentes_en_quetzales" BEFORE INSERT ON "cuentas_por_pagar"."aplicaciones_de_pagos" FOR EACH ROW EXECUTE FUNCTION "cuentas_por_pagar"."completar_equivalentes_en_quetzales"();
--> statement-breakpoint
CREATE TRIGGER "completar_equivalentes_en_quetzales" BEFORE INSERT ON "cuentas_por_pagar"."pagos" FOR EACH ROW EXECUTE FUNCTION "cuentas_por_pagar"."completar_equivalentes_en_quetzales"();
--> statement-breakpoint
CREATE TRIGGER "completar_equivalentes_en_quetzales" BEFORE INSERT ON "cuentas_por_pagar"."ajustes_de_saldo" FOR EACH ROW EXECUTE FUNCTION "cuentas_por_pagar"."completar_equivalentes_en_quetzales"();
--> statement-breakpoint
CREATE TRIGGER "completar_equivalentes_en_quetzales" BEFORE INSERT ON "cuentas_por_pagar"."reintegros" FOR EACH ROW EXECUTE FUNCTION "cuentas_por_pagar"."completar_equivalentes_en_quetzales"();
