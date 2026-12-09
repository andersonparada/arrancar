-- CU-2: la auditoría de los ciclos (con sus cierres y reaperturas) y de las plantaciones no se depura mientras exista la
-- empresa (catálogo de la migración 0024 del core): el costo de producción sostiene el ISR hasta que prescriba la
-- obligación (Código Tributario arts. 47 y 112) y la plantación vive años. Corre como dueño, así que puede escribir en el
-- catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.ciclos', 'Ciclos de cultivo con su costo de producción, cierres y reaperturas, mientras no prescriba la obligación (Código Tributario arts. 47 y 112)'),
  ('cultivos.plantaciones', 'Plantaciones permanentes: su costo de formación se capitaliza y se deprecia durante años (ISR art. 28)')
ON CONFLICT DO NOTHING;
