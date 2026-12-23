-- CT-ORI-g: desde ahora un descarte decide si el costo de una compra es gasto, así que su auditoría no se depura mientras
-- exista la empresa. Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('activos-fijos.bandeja', 'Decide si una compra es costo de un activo o gasto (Código Tributario arts. 112 "A" y 47)')
ON CONFLICT DO NOTHING;
