ALTER TABLE "planilla"."puestos" DROP CONSTRAINT "puestos_contrato_valido";--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD COLUMN "fecha_de_envio_a_dgt" date;--> statement-breakpoint
ALTER TABLE "planilla"."puestos" ADD COLUMN "naturaleza_de_la_labor" text DEFAULT 'permanente' NOT NULL;--> statement-breakpoint
-- PL-CR (§23.3): el puesto dice la naturaleza de la labor; el tipo de contrato es de cada relación. Lo indefinido es permanente.
UPDATE "planilla"."puestos" SET "naturaleza_de_la_labor" = CASE WHEN "tipo_de_contrato" = 'indefinido' THEN 'permanente' ELSE 'temporal' END;--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD COLUMN "antiguedad_desde" date;--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD COLUMN "modalidad_del_plazo" text;--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD COLUMN "descripcion_del_hecho" text;--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD COLUMN "fecha_de_celebracion" date;--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD COLUMN "constancia_verbal_entregada_en" date;--> statement-breakpoint
-- El registro del contrato en el Ministerio de Trabajo es hoy el envío a la Dirección General de Trabajo (CT art. 28): se renombra.
ALTER TABLE "planilla"."relaciones_laborales" RENAME COLUMN "fecha_de_registro_mintrab" TO "fecha_de_envio_a_dgt";--> statement-breakpoint
-- Lo ya guardado: la antigüedad corre desde el inicio, el plazo fijo vence en una fecha y lo escrito se celebró al empezar.
UPDATE "planilla"."relaciones_laborales" SET "antiguedad_desde" = "fecha_de_inicio";--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ALTER COLUMN "antiguedad_desde" SET NOT NULL;--> statement-breakpoint
UPDATE "planilla"."relaciones_laborales" SET "modalidad_del_plazo" = 'fecha' WHERE "tipo_de_contrato" = 'plazo_fijo';--> statement-breakpoint
UPDATE "planilla"."relaciones_laborales" SET "fecha_de_celebracion" = "fecha_de_inicio" WHERE "contrato_escrito";--> statement-breakpoint
UPDATE "planilla"."relaciones_laborales" SET "fecha_de_envio_a_dgt" = NULL WHERE NOT "contrato_escrito";--> statement-breakpoint
CREATE INDEX "relaciones_laborales_cadena_idx" ON "planilla"."relaciones_laborales" USING btree ("trabajador_id","fecha_de_inicio");--> statement-breakpoint
ALTER TABLE "planilla"."puestos" DROP COLUMN "tipo_de_contrato";--> statement-breakpoint
ALTER TABLE "planilla"."puestos" ADD CONSTRAINT "puestos_naturaleza_valida" CHECK ("planilla"."puestos"."naturaleza_de_la_labor" in ('permanente', 'temporal'));--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_modalidad_valida" CHECK (("planilla"."relaciones_laborales"."tipo_de_contrato" = 'plazo_fijo') = ("planilla"."relaciones_laborales"."modalidad_del_plazo" is not null) and ("planilla"."relaciones_laborales"."modalidad_del_plazo" is null or "planilla"."relaciones_laborales"."modalidad_del_plazo" in ('fecha', 'hecho')));--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_hecho_valido" CHECK (coalesce("planilla"."relaciones_laborales"."modalidad_del_plazo" = 'hecho', false) = ("planilla"."relaciones_laborales"."descripcion_del_hecho" is not null) and ("planilla"."relaciones_laborales"."descripcion_del_hecho" is null or char_length("planilla"."relaciones_laborales"."descripcion_del_hecho") between 10 and 300));--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_antiguedad_valida" CHECK ("planilla"."relaciones_laborales"."antiguedad_desde" <= "planilla"."relaciones_laborales"."fecha_de_inicio");--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_celebracion_valida" CHECK ("planilla"."relaciones_laborales"."contrato_escrito" = ("planilla"."relaciones_laborales"."fecha_de_celebracion" is not null));--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_envio_a_dgt_valido" CHECK ("planilla"."relaciones_laborales"."fecha_de_envio_a_dgt" is null or "planilla"."relaciones_laborales"."contrato_escrito");--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_constancia_valida" CHECK ("planilla"."relaciones_laborales"."constancia_verbal_entregada_en" is null or not "planilla"."relaciones_laborales"."contrato_escrito");--> statement-breakpoint

-- Una condición con recibos solo cambia su fin de vigencia y ahora también la fecha en que se envió a la DGT su modificación
-- (CT art. 28): es un dato de seguimiento que no toca lo pagado. Mismo cuerpo que la 0011, con la marca nueva.
CREATE OR REPLACE FUNCTION planilla.proteger_condicion_con_recibos()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  condiciones uuid[] := ARRAY[]::uuid[];
  sin_marcas text[] := ARRAY['vigente_hasta', 'fecha_de_envio_a_dgt', 'actualizado_en', 'actualizado_por'];
BEGIN
  IF TG_TABLE_NAME = 'condiciones' THEN
    IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - sin_marcas) = (to_jsonb(OLD) - sin_marcas) THEN RETURN NEW; END IF;
    condiciones := ARRAY[OLD.id];
  ELSE
    IF TG_OP <> 'INSERT' THEN condiciones := condiciones || OLD.condicion_id; END IF;
    IF TG_OP <> 'DELETE' THEN condiciones := condiciones || NEW.condicion_id; END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM planilla.recibos r WHERE r.condicion_id = ANY (condiciones)) THEN
    RAISE EXCEPTION 'condicion_con_recibos' USING ERRCODE = 'AR010';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
