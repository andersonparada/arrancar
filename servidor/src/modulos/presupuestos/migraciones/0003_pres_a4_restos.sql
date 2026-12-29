ALTER TABLE "presupuestos"."cambios" ADD COLUMN "clave_de_idempotencia" uuid;--> statement-breakpoint
ALTER TABLE "presupuestos"."cambios" ADD COLUMN "hash_del_contenido" text;--> statement-breakpoint
CREATE UNIQUE INDEX "cambios_idempotencia_unica" ON "presupuestos"."cambios" USING btree ("empresa_id","clave_de_idempotencia") WHERE "presupuestos"."cambios"."clave_de_idempotencia" is not null;--> statement-breakpoint
ALTER TABLE "presupuestos"."cambios" ADD CONSTRAINT "cambios_idempotencia_completa" CHECK (("presupuestos"."cambios"."clave_de_idempotencia" is null) = ("presupuestos"."cambios"."hash_del_contenido" is null));--> statement-breakpoint

-- Las autorizaciones (aprobar, ampliar, trasladar, cambiar el principal) y lo que cambia de dónde sale lo real o lo que
-- mide un rubro no se depuran: es quién decidió y por qué.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('presupuestos.presupuestos', 'Aprobaciones, cambios a lo aprobado y presupuesto principal'),
  ('presupuestos.rubros', 'De dónde sale lo real de cada rubro y lo que mueve')
ON CONFLICT DO NOTHING;
