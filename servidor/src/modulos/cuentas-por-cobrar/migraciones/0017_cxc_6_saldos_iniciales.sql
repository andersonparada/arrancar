ALTER TABLE "cuentas_por_cobrar"."cobros" ALTER COLUMN "clase_de_recibo" DROP DEFAULT;--> statement-breakpoint
CREATE UNIQUE INDEX "documentos_saldo_inicial_unico" ON "cuentas_por_cobrar"."documentos" USING btree ("empresa_id","cliente_id","tipo",coalesce("serie", ''),"numero") WHERE "cuentas_por_cobrar"."documentos"."origen" = 'saldo_inicial' and "cuentas_por_cobrar"."documentos"."estado" = 'vigente';--> statement-breakpoint
-- La auditoría de lo que se corrige o se quita de los saldos iniciales no se depura mientras exista la empresa (catálogo
-- del core), como la de los documentos y los cobros. Corre como dueño.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('cuentas-por-cobrar.saldos-iniciales', 'Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)')
ON CONFLICT DO NOTHING;
