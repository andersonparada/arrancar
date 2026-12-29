INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('produccion.recetas', 'Cómo se hacía cada producto y quién lo cambió'),
  ('produccion.ordenes', 'Lotes anulados'),
  ('produccion.costos', 'Costos de producción puestos al día o deshechos'),
  ('produccion.configuracion', 'Si los sueldos y el gas entran al costo')
ON CONFLICT ("recurso") DO NOTHING;
