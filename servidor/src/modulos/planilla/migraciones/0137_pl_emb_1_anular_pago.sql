-- PL-EMB-1 (docs/modulos/diseno-planilla.md §43.7): el disparador 10 solo mide la devolución al aprobar. Volver de
-- pagada a aprobada al anular un pago no es aprobar: la devolución ya es parte del recibo y rige lo de §40.
DROP TRIGGER proteger_aprobacion_con_devolucion ON planilla.planillas;
--> statement-breakpoint
CREATE TRIGGER proteger_aprobacion_con_devolucion BEFORE UPDATE OF estado ON planilla.planillas
  FOR EACH ROW WHEN (OLD.estado NOT IN ('aprobada', 'pagada') AND NEW.estado = 'aprobada')
  EXECUTE FUNCTION planilla.proteger_aprobacion_con_devolucion();
