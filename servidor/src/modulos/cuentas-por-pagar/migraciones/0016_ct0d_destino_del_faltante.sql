ALTER TABLE "cuentas_por_pagar"."retiros_de_efectivo" ADD COLUMN "destino_del_faltante" text;--> statement-breakpoint
-- Los retiros ya liquidados con faltante toman «perdida» (lo más conservador) y queda constancia en la auditoría.
INSERT INTO "core"."auditoria" ("cuenta_id", "empresa_id", "recurso", "registro_id", "accion", "motivo", "anterior")
SELECT e."cuenta_id", r."empresa_id", 'cuentas-por-pagar.retiros', r."id"::text, 'ajustar',
	'CT-0d: el faltante liquidado antes de que existiera su destino se asume como pérdida',
	jsonb_build_object('faltante', r."faltante"::text, 'motivoDeFaltante', r."motivo_de_faltante", 'destinoDelFaltante', null)
FROM "cuentas_por_pagar"."retiros_de_efectivo" r
JOIN "core"."empresas" e ON e."id" = r."empresa_id"
WHERE r."faltante" > 0;--> statement-breakpoint
UPDATE "cuentas_por_pagar"."retiros_de_efectivo" SET "destino_del_faltante" = 'perdida' WHERE "faltante" > 0;--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."retiros_de_efectivo" ADD CONSTRAINT "retiros_destino_de_faltante" CHECK (("cuentas_por_pagar"."retiros_de_efectivo"."faltante" > 0) = ("cuentas_por_pagar"."retiros_de_efectivo"."destino_del_faltante" is not null));--> statement-breakpoint
ALTER TABLE "cuentas_por_pagar"."retiros_de_efectivo" ADD CONSTRAINT "retiros_destino_de_faltante_valido" CHECK ("cuentas_por_pagar"."retiros_de_efectivo"."destino_del_faltante" is null or "cuentas_por_pagar"."retiros_de_efectivo"."destino_del_faltante" in ('cuenta_por_cobrar_al_custodio', 'perdida'));