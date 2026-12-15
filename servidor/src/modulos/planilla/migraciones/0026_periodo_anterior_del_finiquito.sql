ALTER TABLE "planilla"."parametros_legales" DROP CONSTRAINT "parametros_legales_clave_valida";--> statement-breakpoint
ALTER TABLE "planilla"."parametros_legales" ADD CONSTRAINT "parametros_legales_clave_valida" CHECK ("planilla"."parametros_legales"."clave" in ('igss_laboral_pct', 'igss_patronal_pct', 'irtra_pct', 'intecap_pct', 'bonificacion_incentivo_mensual', 'recargo_hora_extra_pct', 'embargo_alimentos_max_pct', 'embargo_comun_max_pct', 'embargo_adicional_con_alimentos_pct', 'embargo_total_max_con_alimentos_pct', 'provision_indemnizacion_fiscal_pct', 'umbral_bancarizacion', 'jornada_total_max_horas', 'aguinaldo_pct', 'bono_14_pct', 'vacaciones_dias_por_anio', 'vacaciones_meses_promedio_agricola', 'vacaciones_meses_promedio_general', 'vacaciones_dias_minimos_trabajados', 'finiquito_periodos_anteriores_max', 'contrato_verbal_dias_max', 'contrato_verbal_obra_monto_max'));--> statement-breakpoint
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
