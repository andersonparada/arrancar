-- LC-DP-9: las entradas de las compras devueltas, como las salidas: solo se anulan y la anulación no cambia.
CREATE TRIGGER solo_se_anula BEFORE UPDATE ON cuentas_por_cobrar.entradas_de_valores
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.solo_se_anula();
--> statement-breakpoint
CREATE TRIGGER anotar_anulacion BEFORE UPDATE ON cuentas_por_cobrar.entradas_de_valores
  FOR EACH ROW EXECUTE FUNCTION cuentas_por_cobrar.anotar_una_sola_vez(
    'fecha_de_anulacion', 'anulado_en', 'anulado_por', 'motivo_de_anulacion');
--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.entradas-de-valores', 'Qué dinero volvió al guardado por una compra devuelta, y cuándo se anuló.')
ON CONFLICT DO NOTHING;
