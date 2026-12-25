-- CXC-DG-C: el motivo de la anulación de una salida o un ajuste tampoco se cambia después.
DROP TRIGGER anotar_anulacion ON cuentas_por_cobrar.salidas_de_valores;
--> statement-breakpoint
CREATE TRIGGER anotar_anulacion BEFORE UPDATE ON cuentas_por_cobrar.salidas_de_valores
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez(
    'fecha_de_anulacion', 'anulado_en', 'anulado_por', 'motivo_de_anulacion');
--> statement-breakpoint
DROP TRIGGER anotar_anulacion ON cuentas_por_cobrar.ajustes_de_conteo;
--> statement-breakpoint
CREATE TRIGGER anotar_anulacion BEFORE UPDATE ON cuentas_por_cobrar.ajustes_de_conteo
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez(
    'fecha_de_anulacion', 'anulado_en', 'anulado_por', 'motivo_de_anulacion');
