ALTER TABLE "planilla"."intervinientes_de_planilla" DROP CONSTRAINT "intervinientes_papel_valido";--> statement-breakpoint
-- A mano: PostgreSQL no cambia el tipo de una columna que un disparador nombra; se quita y se vuelve a crear igual (0098).
DROP TRIGGER verificar_reparto_de_jornada ON "planilla"."novedades";--> statement-breakpoint
ALTER TABLE "planilla"."novedades" ALTER COLUMN "cantidad" SET DATA TYPE numeric;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER verificar_reparto_de_jornada
  AFTER INSERT OR UPDATE OF "estado", "fecha", "clase", "concepto_id", "cantidad", "origen", "documento_de_origen_id", "asistente_id" ON "planilla"."novedades"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.origen = 'cuadrilla')
  EXECUTE FUNCTION planilla.verificar_reparto_de_jornada();--> statement-breakpoint
ALTER TABLE "planilla"."operaciones_idempotentes" ADD COLUMN "resumen" text;--> statement-breakpoint
ALTER TABLE "planilla"."intervinientes_de_planilla" ADD CONSTRAINT "intervinientes_papel_valido" CHECK ("planilla"."intervinientes_de_planilla"."papel" in ('novedad', 'ajuste', 'calculo', 'trabajadores', 'alta_de_trabajador', 'cambio_de_cuenta', 'cambio_de_salario', 'novedad_de_monto', 'reparto_de_cuadrilla', 'dia_de_cuadrilla', 'precio_de_labor'));