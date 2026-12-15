-- PL-FT (diseno-planilla.md §26.2): cuántos períodos anteriores al en curso se reclaman en un finiquito. Es cifra de la ley
-- con vigencia (CT art. 264: prescripción de 2 años); soporte la corrige con una versión nueva. Corre como dueño de la base y
-- deja la fila en `core.bitacora_superacceso`, como las que carga soporte.
WITH nuevas AS (
	INSERT INTO "planilla"."parametros_legales" ("clave", "vigente_desde", "version", "valor", "fuente") VALUES
		('finiquito_periodos_anteriores_max', '2026-01-01', 1, 2.0000, 'Código de Trabajo, art. 264: prescripción de 2 años (por cotejar con el DCA)')
	RETURNING "clave", "vigente_desde", "version", "valor"
)
INSERT INTO "core"."bitacora_superacceso" ("usuario_id", "empresa_id", "accion", "detalle")
SELECT u."id", NULL, 'planilla.parametro_agregado',
	jsonb_build_object('tabla', 'planilla.parametros_legales', 'clave', n."clave", 'vigenteDesde', n."vigente_desde", 'version', n."version", 'valor', n."valor"::text)
FROM nuevas n
CROSS JOIN (SELECT "id" FROM "core"."usuarios" WHERE "es_superacceso" ORDER BY "creado_en" LIMIT 1) u;
