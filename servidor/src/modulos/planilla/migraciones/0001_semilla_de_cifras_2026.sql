-- PL-0a: semilla 2026 de las cifras de la ley (docs/modulos/diseno-planilla.md §5.1, §5.2, §5.3 y §5.3b). Corre como
-- dueño de la base. Desde aquí solo soporte agrega filas (otra vigencia, o la misma con versión mayor).
-- La columna `fuente` la coteja el contador en la revisión del paso. No se siembran, por no tener cifra acordada:
-- `embargo_adicional_con_alimentos_pct` (PL-8, espera al abogado laboralista), `provision_indemnizacion_fiscal_pct` y
-- `umbral_bancarizacion` (pendientes en §18): los carga soporte cuando el contador las confirme.
INSERT INTO "planilla"."parametros_legales" ("clave", "vigente_desde", "version", "valor", "fuente") VALUES
	('igss_laboral_pct', '2026-01-01', 1, 4.8300, 'Acuerdo 1124 de la Junta Directiva del IGSS: cuota laboral 4.83 %'),
	('igss_patronal_pct', '2026-01-01', 1, 10.6700, 'Acuerdo 1124 de la Junta Directiva del IGSS: cuota patronal 10.67 %'),
	('irtra_pct', '2026-01-01', 1, 1.0000, 'Decreto 1440 del Congreso: aporte patronal al IRTRA, 1 % de los salarios'),
	('intecap_pct', '2026-01-01', 1, 1.0000, 'Decreto 17-72 del Congreso: aporte patronal al INTECAP, 1 % de los salarios'),
	('bonificacion_incentivo_mensual', '2026-01-01', 1, 250.0000, 'Decretos 78-89 y 37-2001 del Congreso: bonificación incentivo, Q250 mensuales'),
	('recargo_hora_extra_pct', '2026-01-01', 1, 50.0000, 'Código de Trabajo, art. 121: recargo del 50 % a la hora extraordinaria'),
	('embargo_alimentos_max_pct', '2026-01-01', 1, 50.0000, 'Código de Trabajo, arts. 96 y 97: límite del embargo por alimentos (por revisar, P-14)'),
	('embargo_excedente_max_pct', '2026-01-01', 1, 35.0000, 'Código de Trabajo, arts. 96 y 97: límite del embargo sobre el excedente del mínimo (por revisar, P-14)'),
	('jornada_total_max_horas', '2026-01-01', 1, 12.0000, 'Código de Trabajo, art. 122: jornada ordinaria más extraordinaria, hasta 12 horas al día');
--> statement-breakpoint
INSERT INTO "planilla"."salarios_minimos" ("actividad", "circunscripcion", "vigente_desde", "version", "diario", "mensual", "fuente") VALUES
	('agricola', 1, '2026-01-01', 1, 124.64, 3791.20, 'Acuerdo Gubernativo 256-2025, Diario de Centro América del 22-12-2025'),
	('agricola', 2, '2026-01-01', 1, 119.21, 3625.89, 'Acuerdo Gubernativo 256-2025, Diario de Centro América del 22-12-2025'),
	('no_agricola', 1, '2026-01-01', 1, 131.58, 4002.28, 'Acuerdo Gubernativo 256-2025, Diario de Centro América del 22-12-2025'),
	('no_agricola', 2, '2026-01-01', 1, 125.49, 3816.90, 'Acuerdo Gubernativo 256-2025, Diario de Centro América del 22-12-2025'),
	('exportadora_maquila', 1, '2026-01-01', 1, 112.10, 3409.73, 'Acuerdo Gubernativo 256-2025, Diario de Centro América del 22-12-2025'),
	('exportadora_maquila', 2, '2026-01-01', 1, 105.90, 3221.10, 'Acuerdo Gubernativo 256-2025, Diario de Centro América del 22-12-2025');
--> statement-breakpoint
-- Guatemala (01) es la circunscripción 1; los otros 21 departamentos, la 2.
INSERT INTO "planilla"."circunscripciones" ("departamento_codigo", "circunscripcion", "vigente_desde", "version", "fuente")
SELECT d."codigo", CASE WHEN d."codigo" = '01' THEN 1 ELSE 2 END, '2026-01-01', 1,
	'Acuerdo Gubernativo 256-2025: circunscripciones económicas (por cotejar con el DCA)'
FROM "core"."departamentos" d;
--> statement-breakpoint
-- Suspensión sin IGSS (Código de Trabajo, art. 67): la mitad del salario durante los meses que cubre cada antigüedad.
INSERT INTO "planilla"."escala_de_suspension_sin_igss" ("antiguedad_minima_meses", "meses_cubiertos", "porcentaje", "vigente_desde", "version", "fuente") VALUES
	(2, 1, 50.0000, '2026-01-01', 1, 'Código de Trabajo, art. 67 (por cotejar con el DCA)'),
	(6, 2, 50.0000, '2026-01-01', 1, 'Código de Trabajo, art. 67 (por cotejar con el DCA)'),
	(9, 4, 50.0000, '2026-01-01', 1, 'Código de Trabajo, art. 67 (por cotejar con el DCA)');
