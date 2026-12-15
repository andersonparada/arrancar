ALTER TABLE "planilla"."saldos_iniciales" DROP CONSTRAINT "saldos_iniciales_relacion_fk";
--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_id_ubicacion_unico" UNIQUE("id","empresa_id","trabajador_id","localidad_id");
--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_id_grupo_unico" UNIQUE("id","empresa_id","grupo_de_pago_id");
--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_relacion_grupo_fk" FOREIGN KEY ("relacion_id","empresa_id","grupo_de_pago_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id","grupo_de_pago_id") ON DELETE cascade ON UPDATE cascade;
--> statement-breakpoint
ALTER TABLE "planilla"."saldos_iniciales" ADD CONSTRAINT "saldos_iniciales_relacion_fk" FOREIGN KEY ("relacion_id","empresa_id","trabajador_id","localidad_id") REFERENCES "planilla"."relaciones_laborales"("id","empresa_id","trabajador_id","localidad_id") ON DELETE cascade ON UPDATE cascade;
