ALTER TABLE "planilla"."novedades" DROP CONSTRAINT "novedades_clase_valida";--> statement-breakpoint
ALTER TABLE "planilla"."novedades" DROP CONSTRAINT "novedades_origen_valido";--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD COLUMN "precio" numeric(14, 4);--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD COLUMN "parte_del_dia" numeric(5, 4);--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD COLUMN "parte_garantizada" numeric(5, 4);--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD COLUMN "asistencia_del_dia_id" uuid;--> statement-breakpoint
CREATE INDEX "novedades_asistencia_del_dia_idx" ON "planilla"."novedades" USING btree ("asistencia_del_dia_id") WHERE "planilla"."novedades"."asistencia_del_dia_id" is not null;--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_precio_valido" CHECK ("planilla"."novedades"."precio" is null or ("planilla"."novedades"."precio" > 0 and "planilla"."novedades"."origen" = 'dia_de_cuadrilla' and "planilla"."novedades"."clase" in ('dias', 'horas', 'horas_ordinarias', 'unidades')));--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_parte_del_dia_valida" CHECK ("planilla"."novedades"."parte_del_dia" is null or ("planilla"."novedades"."parte_del_dia" between 0 and 1 and "planilla"."novedades"."clase" in ('unidades', 'horas_ordinarias')));--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_parte_garantizada_valida" CHECK ("planilla"."novedades"."parte_garantizada" is null or "planilla"."novedades"."parte_garantizada" between 0 and 1);--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_del_dia_validas" CHECK (("planilla"."novedades"."origen" = 'dia_de_cuadrilla') = ("planilla"."novedades"."asistencia_del_dia_id" is not null));--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_horas_ordinarias_del_dia" CHECK ("planilla"."novedades"."clase" <> 'horas_ordinarias' or "planilla"."novedades"."origen" = 'dia_de_cuadrilla');--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_clase_valida" CHECK ("planilla"."novedades"."clase" in ('ausencia', 'dias', 'horas', 'unidades', 'monto', 'horas_ordinarias'));--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD CONSTRAINT "novedades_origen_valido" CHECK ("planilla"."novedades"."origen" in ('manual', 'cultivos', 'ganaderia', 'descuentos', 'cuadrilla', 'dia_de_cuadrilla'));