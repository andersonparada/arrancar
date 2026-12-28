ALTER TABLE "planilla"."asuetos_de_empresa" ADD COLUMN "inactivo_desde" date;--> statement-breakpoint
-- Las planillas que ya existen se quedan con la fecha de esta migración (lo calculado antes no trae los asuetos de la
-- empresa) sin actualizar ninguna fila; las nuevas, con «-infinity».
ALTER TABLE "planilla"."planillas" ADD COLUMN "asuetos_de_empresa_desde" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."planillas" ALTER COLUMN "asuetos_de_empresa_desde" SET DEFAULT '-infinity';
