-- CXC-DG-C: lo del dinero guardado no se corrige. Una salida o un ajuste solo pasa de vigente a anulado.
CREATE FUNCTION cuentas_por_cobrar.solo_se_anula() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF OLD.estado IS DISTINCT FROM NEW.estado AND NOT (OLD.estado = 'vigente' AND NEW.estado = 'anulado') THEN
    RAISE EXCEPTION 'Un registro anulado no vuelve a estar vigente.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
--> statement-breakpoint
CREATE TRIGGER solo_se_anula BEFORE UPDATE ON cuentas_por_cobrar.salidas_de_valores
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.solo_se_anula();
--> statement-breakpoint
CREATE TRIGGER solo_se_anula BEFORE UPDATE ON cuentas_por_cobrar.ajustes_de_conteo
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.solo_se_anula();
--> statement-breakpoint
CREATE TRIGGER anotar_anulacion BEFORE UPDATE ON cuentas_por_cobrar.salidas_de_valores
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez('fecha_de_anulacion', 'anulado_en', 'anulado_por');
--> statement-breakpoint
CREATE TRIGGER anotar_anulacion BEFORE UPDATE ON cuentas_por_cobrar.ajustes_de_conteo
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez('fecha_de_anulacion', 'anulado_en', 'anulado_por');
--> statement-breakpoint
-- Sus entradas de auditoría no se depuran mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.salidas-de-valores', 'Lo que salió del dinero cobrado sin caja: quién lo dio, a quién y para qué.'),
  ('cuentas-por-cobrar.conteos-de-valores', 'Cuánto dinero guardado se contó y cuánto se esperaba.'),
  ('cuentas-por-cobrar.ajustes-de-conteo', 'Faltantes y sobrantes del dinero guardado y quién los explicó.')
ON CONFLICT DO NOTHING;
