ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD COLUMN "fecha_de_saldo_inicial" date;--> statement-breakpoint
-- Las de saldo inicial de antes de LV-9 nacían con el mes de su documento: es lo único que quedó guardado.
UPDATE "libro_de_ventas"."retenciones_recibidas" SET "fecha_de_saldo_inicial" = "periodo_de_aplicacion"
WHERE "origen" = 'saldo_inicial';--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_fecha_de_saldo_inicial" CHECK (("libro_de_ventas"."retenciones_recibidas"."origen" = 'saldo_inicial') = ("libro_de_ventas"."retenciones_recibidas"."fecha_de_saldo_inicial" is not null));--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_saldo_inicial_no_antes" CHECK ("libro_de_ventas"."retenciones_recibidas"."fecha_de_saldo_inicial" is null or "libro_de_ventas"."retenciones_recibidas"."periodo_de_aplicacion" >= date_trunc('month', "libro_de_ventas"."retenciones_recibidas"."fecha_de_saldo_inicial"::timestamp)::date);--> statement-breakpoint
-- Los cambios de las dos variables auditadas del mes de aplicación se conservan mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('libro-de-ventas.configuracion', 'Decide en qué mes se resta el IVA retenido: respalda las declaraciones.')
ON CONFLICT DO NOTHING;
