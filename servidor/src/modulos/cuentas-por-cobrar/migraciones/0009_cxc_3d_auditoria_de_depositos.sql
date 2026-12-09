-- CXC-3d (docs/modulos/diseno-ventas-y-caja.md, §24.8-E): la auditoría de los depósitos de efectivo directo no se
-- depura mientras exista la empresa (catálogo del core), como la de los cobros.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.depositos-de-efectivo', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)')
ON CONFLICT DO NOTHING;
