-- La historia de los descartes dice si la línea estaba en el puente en una fecha pasada (CT-INV, respuesta a la revisión).
-- Los descartes anteriores toman su día de la hora en que se guardaron; ninguno estaba en el puente.
ALTER TABLE "inventarios"."descartes_de_lineas" ADD COLUMN "fecha" date;--> statement-breakpoint
ALTER TABLE "inventarios"."descartes_de_lineas" ADD COLUMN "estaba_en_el_puente" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "inventarios"."descartes_de_lineas" ADD COLUMN "fecha_de_devolucion" date;--> statement-breakpoint
UPDATE "inventarios"."descartes_de_lineas" SET
  "fecha" = ("creado_en" at time zone 'America/Guatemala')::date,
  "fecha_de_devolucion" = ("devuelto_en" at time zone 'America/Guatemala')::date;--> statement-breakpoint
ALTER TABLE "inventarios"."descartes_de_lineas" ALTER COLUMN "fecha" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "descartes_de_lineas_linea_fecha_idx" ON "inventarios"."descartes_de_lineas" USING btree ("linea_de_documento_id","fecha");
