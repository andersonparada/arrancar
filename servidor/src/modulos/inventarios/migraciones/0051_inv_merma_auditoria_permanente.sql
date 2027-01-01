-- INV-MERMA: quién registró o anuló un porcentaje de merma normal no se depura mientras exista la empresa: es el respaldo
-- de lo que se separó como merma en ajustes que valen hasta que prescriba la obligación (Código Tributario arts. 47 y
-- 112). Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('inventarios.mermas', 'Dictámenes y porcentajes de merma normal con que se separó merma en los ajustes (Código Tributario arts. 47 y 112)')
ON CONFLICT DO NOTHING;
