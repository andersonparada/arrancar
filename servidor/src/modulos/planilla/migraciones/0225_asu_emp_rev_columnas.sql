ALTER TABLE "planilla"."asuetos_de_empresa" ADD COLUMN "concedido_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "planilla"."lineas_de_recibo" ADD COLUMN "fecha_del_asueto" date;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ADD COLUMN "asuetos_de_empresa_movidos_en" timestamp with time zone;