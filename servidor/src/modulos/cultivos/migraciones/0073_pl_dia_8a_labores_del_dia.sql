ALTER TABLE "cultivos"."labores" DROP CONSTRAINT "labores_jornales_en_medios";--> statement-breakpoint
ALTER TABLE "cultivos"."labores" DROP CONSTRAINT "labores_tarifa_de_jornales";--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" DROP CONSTRAINT "trabajadores_de_labor_jornales_validos";--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD COLUMN "origen_de_jornales" text DEFAULT 'cultivos' NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD COLUMN "labor_del_dia_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD COLUMN "unidad" text;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD COLUMN "unidades" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "cultivos"."tipos_de_labor" ADD COLUMN "labor_de_planilla_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD COLUMN "trabajador_id" uuid;--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD COLUMN "parte" numeric(5, 4);--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD COLUMN "horas" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD COLUMN "unidades" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD COLUMN "vigente" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_labor_del_dia_fk" FOREIGN KEY ("labor_del_dia_id","empresa_id") REFERENCES "planilla"."tarjetas_del_dia"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."tipos_de_labor" ADD CONSTRAINT "tipos_de_labor_labor_de_planilla_fk" FOREIGN KEY ("labor_de_planilla_id","empresa_id") REFERENCES "planilla"."labores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD CONSTRAINT "trabajadores_de_labor_trabajador_fk" FOREIGN KEY ("trabajador_id","empresa_id") REFERENCES "planilla"."trabajadores"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "labores_labor_del_dia_unica" ON "cultivos"."labores" USING btree ("labor_del_dia_id","ciclo_id") WHERE "cultivos"."labores"."estado" = 'vigente';--> statement-breakpoint
CREATE UNIQUE INDEX "tipos_de_labor_labor_de_planilla_unica" ON "cultivos"."tipos_de_labor" USING btree ("labor_de_planilla_id") WHERE "cultivos"."tipos_de_labor"."labor_de_planilla_id" is not null;--> statement-breakpoint
CREATE INDEX "trabajadores_de_labor_trabajador_idx" ON "cultivos"."trabajadores_de_labor" USING btree ("trabajador_id") WHERE "cultivos"."trabajadores_de_labor"."trabajador_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "trabajadores_de_labor_trabajador_unico" ON "cultivos"."trabajadores_de_labor" USING btree ("labor_id","trabajador_id") WHERE "cultivos"."trabajadores_de_labor"."vigente" and "cultivos"."trabajadores_de_labor"."trabajador_id" is not null;--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_origen_de_jornales_valido" CHECK ("cultivos"."labores"."origen_de_jornales" in ('cultivos', 'planilla'));--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_del_dia_validas" CHECK (("cultivos"."labores"."origen_de_jornales" = 'planilla') = ("cultivos"."labores"."labor_del_dia_id" is not null) and ("cultivos"."labores"."origen_de_jornales" <> 'planilla' or ("cultivos"."labores"."tarifa" is null and "cultivos"."labores"."costo_de_jornales" = 0 and "cultivos"."labores"."carga_laboral" = 0)));--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_unidades_validas" CHECK ("cultivos"."labores"."unidades" is null or "cultivos"."labores"."unidades" >= 0);--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_jornales_en_medios" CHECK ("cultivos"."labores"."jornales" >= 0 and ("cultivos"."labores"."origen_de_jornales" = 'planilla' or "cultivos"."labores"."jornales" * 2 = trunc("cultivos"."labores"."jornales" * 2)));--> statement-breakpoint
ALTER TABLE "cultivos"."labores" ADD CONSTRAINT "labores_tarifa_de_jornales" CHECK (("cultivos"."labores"."origen_de_jornales" = 'planilla' or ("cultivos"."labores"."jornales" > 0) = ("cultivos"."labores"."tarifa" is not null)) and ("cultivos"."labores"."tarifa" is null or "cultivos"."labores"."tarifa" >= 0));--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD CONSTRAINT "trabajadores_de_labor_una_persona" CHECK ("cultivos"."trabajadores_de_labor"."jornalero_id" is null or "cultivos"."trabajadores_de_labor"."trabajador_id" is null);--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD CONSTRAINT "trabajadores_de_labor_sin_dpi_de_planilla" CHECK ("cultivos"."trabajadores_de_labor"."trabajador_id" is null or "cultivos"."trabajadores_de_labor"."dpi" is null);--> statement-breakpoint
ALTER TABLE "cultivos"."trabajadores_de_labor" ADD CONSTRAINT "trabajadores_de_labor_jornales_validos" CHECK ("cultivos"."trabajadores_de_labor"."jornales" >= 0 and ("cultivos"."trabajadores_de_labor"."trabajador_id" is not null or ("cultivos"."trabajadores_de_labor"."jornales" > 0 and "cultivos"."trabajadores_de_labor"."jornales" * 2 = trunc("cultivos"."trabajadores_de_labor"."jornales" * 2))));