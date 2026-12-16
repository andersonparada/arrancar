-- CU-7: la auditoría de las cosechas y de las pérdidas no se depura mientras exista la empresa (catálogo del core). Las
-- cosechas fijan el costo con que el producto entra a la bodega, y el acta de la pérdida sostiene el IVA y el ISR.
-- Corre como el dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cultivos.cosechas', 'Cosechas: fijan el costo con que el producto entra a la bodega y sostienen el costo de producción (Código Tributario arts. 47 y 112)'),
  ('cultivos.perdidas', 'Pérdidas del cultivo en pie: el acta sostiene la baja de costo y el IVA del faltante (Ley del IVA art. 3 num. 7; Código Tributario arts. 47 y 112)')
ON CONFLICT DO NOTHING;
