ALTER TABLE "planilla"."parametros_legales" DROP CONSTRAINT "parametros_legales_clave_valida";--> statement-breakpoint
ALTER TABLE "planilla"."asuetos_laborales" ADD COLUMN "aplica_a" text DEFAULT 'todos' NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."escala_de_suspension_sin_igss" ADD COLUMN "comparacion" text DEFAULT 'mayor_o_igual' NOT NULL;--> statement-breakpoint
ALTER TABLE "planilla"."asuetos_laborales" ADD CONSTRAINT "asuetos_laborales_aplica_a_valido" CHECK ("planilla"."asuetos_laborales"."aplica_a" in ('todos', 'madres'));--> statement-breakpoint
ALTER TABLE "planilla"."escala_de_suspension_sin_igss" ADD CONSTRAINT "escala_de_suspension_comparacion_valida" CHECK ("planilla"."escala_de_suspension_sin_igss"."comparacion" in ('mayor', 'mayor_o_igual'));--> statement-breakpoint
ALTER TABLE "planilla"."parametros_legales" ADD CONSTRAINT "parametros_legales_clave_valida" CHECK ("planilla"."parametros_legales"."clave" in ('igss_laboral_pct', 'igss_patronal_pct', 'irtra_pct', 'intecap_pct', 'bonificacion_incentivo_mensual', 'recargo_hora_extra_pct', 'embargo_alimentos_max_pct', 'embargo_comun_max_pct', 'embargo_adicional_con_alimentos_pct', 'embargo_total_max_con_alimentos_pct', 'provision_indemnizacion_fiscal_pct', 'umbral_bancarizacion', 'jornada_total_max_horas', 'aguinaldo_pct', 'bono_14_pct', 'vacaciones_dias_por_anio', 'vacaciones_meses_promedio_agricola', 'vacaciones_meses_promedio_general', 'vacaciones_dias_minimos_trabajados', 'contrato_verbal_dias_max', 'contrato_verbal_obra_monto_max'));--> statement-breakpoint
-- PL-CR (diseno-planilla.md §23.2). Corre como dueño de la base. Las cifras de la ley solo crecen: cada corrección es una
-- fila de versión mayor y cada fila nueva queda en `core.bitacora_superacceso` como las que carga soporte (si la
-- instalación ya tiene un usuario de soporte; en una base nueva no hay a quién atribuirla).
WITH nuevas AS (
	INSERT INTO "planilla"."parametros_legales" ("clave", "vigente_desde", "version", "valor", "fuente") VALUES
		('embargo_comun_max_pct', '2026-01-01', 2, 35.0000, 'Código de Trabajo, art. 96 e)'),
		('embargo_alimentos_max_pct', '2026-01-01', 2, 50.0000, 'Código de Trabajo, art. 97, primer párrafo'),
		('embargo_adicional_con_alimentos_pct', '2026-01-01', 1, 10.0000, 'Código de Trabajo, art. 97, último párrafo'),
		('embargo_total_max_con_alimentos_pct', '2026-01-01', 1, 50.0000, 'Código de Trabajo, art. 97 (dictamen laboral, §1)'),
		('irtra_pct', '2026-01-01', 2, 1.0000, 'Decreto 1528 del Congreso, art. 12, reformado por el Decreto 43-92: aporte patronal al IRTRA, 1 % de los salarios'),
		('igss_laboral_pct', '2026-01-01', 2, 4.8300, 'IVS 1.83 (Acuerdo 1124) + enfermedad y maternidad 2 + accidentes 1 (acuerdo por confirmar)'),
		('igss_patronal_pct', '2026-01-01', 2, 10.6700, 'IVS 3.67 (Acuerdo 1124) + enfermedad y maternidad 4 + accidentes 3 (acuerdo por confirmar)'),
		('aguinaldo_pct', '2026-01-01', 1, 100.0000, 'Decreto 76-78 del Congreso, art. 1: un mes de salario'),
		('bono_14_pct', '2026-01-01', 1, 100.0000, 'Decreto 42-92 del Congreso, art. 1: un mes de salario'),
		('vacaciones_dias_por_anio', '2026-01-01', 1, 15.0000, 'Código de Trabajo, art. 130: 15 días hábiles por año de servicio'),
		('vacaciones_meses_promedio_agricola', '2026-01-01', 1, 3.0000, 'Código de Trabajo, art. 134 (por cotejar con el DCA)'),
		('vacaciones_meses_promedio_general', '2026-01-01', 1, 12.0000, 'Código de Trabajo, art. 134 (por cotejar con el DCA)'),
		('vacaciones_dias_minimos_trabajados', '2026-01-01', 1, 150.0000, 'Código de Trabajo, art. 131: 150 días trabajados en el año'),
		('contrato_verbal_dias_max', '2026-01-01', 1, 60.0000, 'Código de Trabajo, art. 27: el contrato verbal en las labores agrícolas o ganaderas')
	RETURNING "clave", "vigente_desde", "version", "valor"
)
INSERT INTO "core"."bitacora_superacceso" ("usuario_id", "empresa_id", "accion", "detalle")
SELECT u."id", NULL, 'planilla.parametro_agregado',
	jsonb_build_object('tabla', 'planilla.parametros_legales', 'clave', n."clave", 'vigenteDesde', n."vigente_desde", 'version', n."version", 'valor', n."valor"::text)
FROM nuevas n
CROSS JOIN (SELECT "id" FROM "core"."usuarios" WHERE "es_superacceso" ORDER BY "creado_en" LIMIT 1) u;--> statement-breakpoint
-- Escala del art. 67, versión 2: más de 2 meses cubre 1; 6 meses cubre 2; 9 meses cubre 3 (antes 9 cubría 4).
WITH nuevas AS (
	INSERT INTO "planilla"."escala_de_suspension_sin_igss" ("antiguedad_minima_meses", "comparacion", "meses_cubiertos", "porcentaje", "vigente_desde", "version", "fuente") VALUES
		(2, 'mayor', 1, 50.0000, '2026-01-01', 2, 'Código de Trabajo, art. 67; antigüedad en meses de calendario (LOJ art. 45 c)'),
		(6, 'mayor_o_igual', 2, 50.0000, '2026-01-01', 2, 'Código de Trabajo, art. 67; antigüedad en meses de calendario (LOJ art. 45 c)'),
		(9, 'mayor_o_igual', 3, 50.0000, '2026-01-01', 2, 'Código de Trabajo, art. 67; antigüedad en meses de calendario (LOJ art. 45 c)')
	RETURNING "antiguedad_minima_meses", "comparacion", "meses_cubiertos", "porcentaje", "vigente_desde", "version"
)
INSERT INTO "core"."bitacora_superacceso" ("usuario_id", "empresa_id", "accion", "detalle")
SELECT u."id", NULL, 'planilla.parametro_agregado',
	jsonb_build_object('tabla', 'planilla.escala_de_suspension_sin_igss', 'antiguedadMinimaMeses', n."antiguedad_minima_meses", 'comparacion', n."comparacion", 'mesesCubiertos', n."meses_cubiertos", 'porcentaje', n."porcentaje"::text, 'vigenteDesde', n."vigente_desde", 'version', n."version")
FROM nuevas n
CROSS JOIN (SELECT "id" FROM "core"."usuarios" WHERE "es_superacceso" ORDER BY "creado_en" LIMIT 1) u;--> statement-breakpoint
-- Circunscripciones, versión 2: la misma de cada departamento, con la fuente sin «por cotejar».
WITH nuevas AS (
	INSERT INTO "planilla"."circunscripciones" ("departamento_codigo", "circunscripcion", "vigente_desde", "version", "fuente")
	SELECT c."departamento_codigo", c."circunscripcion", c."vigente_desde", 2, 'Acuerdo Gubernativo 256-2025: circunscripciones económicas'
	FROM "planilla"."circunscripciones" c
	WHERE c."vigente_desde" = '2026-01-01' AND c."version" = 1
	RETURNING "departamento_codigo", "circunscripcion", "vigente_desde", "version"
)
INSERT INTO "core"."bitacora_superacceso" ("usuario_id", "empresa_id", "accion", "detalle")
SELECT u."id", NULL, 'planilla.parametro_agregado',
	jsonb_build_object('tabla', 'planilla.circunscripciones', 'departamentoCodigo', n."departamento_codigo", 'circunscripcion', n."circunscripcion", 'vigenteDesde', n."vigente_desde", 'version', n."version")
FROM nuevas n
CROSS JOIN (SELECT "id" FROM "core"."usuarios" WHERE "es_superacceso" ORDER BY "creado_en" LIMIT 1) u;
