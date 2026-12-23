-- PL-MIN27: salarios mínimos que rigen desde el 1-1-2027 (docs/modulos/diseno-planilla.md §39). El mensual es el
-- publicado, sin la bonificación incentivo y sin recalcularlo desde el diario. Cifras de fuentes secundarias que
-- coinciden: falta cotejar los arts. 2 a 7 con el DCA. Las filas de 2026 no se tocan. Si soporte ya cargó a mano la
-- cifra de una actividad y circunscripción para esa fecha, se respeta la suya. Las circunscripciones no cambian.
INSERT INTO "planilla"."salarios_minimos" ("actividad", "circunscripcion", "vigente_desde", "version", "diario", "mensual", "fuente") VALUES
	('agricola', 1, '2027-01-01', 1, 132.12, 4018.67, 'Acuerdo Gubernativo 244-2026, Diario de Centro América del 22-12-2026 (por cotejar con el DCA)'),
	('agricola', 2, '2027-01-01', 1, 126.36, 3843.44, 'Acuerdo Gubernativo 244-2026, Diario de Centro América del 22-12-2026 (por cotejar con el DCA)'),
	('no_agricola', 1, '2027-01-01', 1, 142.11, 4322.46, 'Acuerdo Gubernativo 244-2026, Diario de Centro América del 22-12-2026 (por cotejar con el DCA)'),
	('no_agricola', 2, '2027-01-01', 1, 135.53, 4122.25, 'Acuerdo Gubernativo 244-2026, Diario de Centro América del 22-12-2026 (por cotejar con el DCA)'),
	('exportadora_maquila', 1, '2027-01-01', 1, 118.83, 3614.31, 'Acuerdo Gubernativo 244-2026, Diario de Centro América del 22-12-2026 (por cotejar con el DCA)'),
	('exportadora_maquila', 2, '2027-01-01', 1, 112.25, 3414.37, 'Acuerdo Gubernativo 244-2026, Diario de Centro América del 22-12-2026 (por cotejar con el DCA)')
ON CONFLICT ON CONSTRAINT "salarios_minimos_vigencia_unica" DO NOTHING;
