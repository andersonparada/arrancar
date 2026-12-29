-- COMP-1: una compensación solo pasa de vigente a anulada; lo pactado no se corrige y la anulación se anota una vez.
CREATE TRIGGER solo_se_anula BEFORE UPDATE ON cuentas_por_cobrar.compensaciones
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.solo_se_anula();
--> statement-breakpoint
CREATE TRIGGER compensaciones_columnas_fijas BEFORE UPDATE ON cuentas_por_cobrar.compensaciones
  FOR EACH ROW EXECUTE FUNCTION core.proteger_columnas(
    'id', 'empresa_id', 'cuenta_id', 'tercero_id', 'cliente_id', 'proveedor_id', 'cobro_id', 'pago_id',
    'contrasena_creada_id', 'numero', 'anio_de_numero', 'fecha', 'monto', 'moneda', 'tipo_de_cambio',
    'referencia_del_acuerdo', 'tipo_de_respaldo', 'numero_de_respaldo', 'fecha_de_respaldo', 'motivo_de_la_fecha',
    'observaciones', 'sin_retencion_por_cobrar_confirmada', 'sin_retencion_por_pagar_confirmada',
    'aviso_del_umbral', 'suma_del_mes', 'clave_de_idempotencia', 'hash_del_contenido', 'creado_en', 'creado_por');
--> statement-breakpoint
CREATE TRIGGER anotar_anulacion BEFORE UPDATE ON cuentas_por_cobrar.compensaciones
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez(
    'fecha_de_anulacion', 'anulado_en', 'anulado_por', 'motivo_de_anulacion', 'referencia_de_anulacion', 'archivo_id');
--> statement-breakpoint
CREATE TRIGGER error_de_registro_fijo BEFORE UPDATE ON cuentas_por_cobrar.compensaciones
  FOR EACH ROW WHEN (OLD.estado = 'anulado')
  EXECUTE FUNCTION core.proteger_columnas('anulada_por_error_de_registro');
--> statement-breakpoint
-- La forma de un cobro no se cambia después: de ella depende que sus dos mitades solo se deshagan juntas.
CREATE TRIGGER cobros_forma_fija BEFORE UPDATE ON cuentas_por_cobrar.cobros
  FOR EACH ROW EXECUTE FUNCTION core.proteger_columnas('forma');
--> statement-breakpoint
-- Su rastro no se depura mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('cuentas-por-cobrar.compensaciones', 'Las deudas que se dieron por pagadas entre sí sin mover dinero.')
ON CONFLICT DO NOTHING;
