ALTER TABLE "planilla"."condiciones" DROP CONSTRAINT "condiciones_tipo_de_pago_valido";--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" DROP CONSTRAINT "condiciones_destajo_sin_salario";--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" DROP CONSTRAINT "condiciones_salario_obligatorio";--> statement-breakpoint
ALTER TABLE "planilla"."puestos" DROP CONSTRAINT "puestos_tipo_de_pago_valido";--> statement-breakpoint
ALTER TABLE "planilla"."puestos" DROP CONSTRAINT "puestos_destajo_sin_salario";--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ADD COLUMN "comision" jsonb;--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_tipo_de_pago_valido" CHECK ("planilla"."condiciones"."tipo_de_pago" in ('sueldo', 'jornal', 'destajo', 'mixto', 'comision'));--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_destajo_sin_salario" CHECK ("planilla"."condiciones"."tipo_de_pago" not in ('destajo', 'comision') or "planilla"."condiciones"."salario_base" is null);--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_salario_obligatorio" CHECK ("planilla"."condiciones"."tipo_de_pago" in ('destajo', 'comision') or "planilla"."condiciones"."salario_base" is not null);--> statement-breakpoint
ALTER TABLE "planilla"."puestos" ADD CONSTRAINT "puestos_tipo_de_pago_valido" CHECK ("planilla"."puestos"."tipo_de_pago" in ('sueldo', 'jornal', 'destajo', 'mixto', 'comision'));--> statement-breakpoint
ALTER TABLE "planilla"."puestos" ADD CONSTRAINT "puestos_destajo_sin_salario" CHECK ("planilla"."puestos"."tipo_de_pago" not in ('destajo', 'comision') or "planilla"."puestos"."salario_base" is null);