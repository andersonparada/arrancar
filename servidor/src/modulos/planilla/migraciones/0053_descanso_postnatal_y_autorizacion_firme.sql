-- PL-EL, revisión de la decisión de §34.15 del 2026-12-16.

-- 1. La lactancia corre desde que la madre regresa a sus labores, después del descanso posnatal (CT arts. 152 y 153):
-- la cifra de los 54 días es ley, con su vigencia y su rastro en la bitácora de soporte. Por cotejar con el DCA.
WITH nuevas AS (
	INSERT INTO "planilla"."parametros_legales" ("clave", "vigente_desde", "version", "valor", "fuente") VALUES
		('descanso_postnatal_dias', '2026-01-01', 1, 54.0000, 'Código de Trabajo, art. 152: 54 días de descanso posnatal (por cotejar con el DCA)')
	RETURNING "clave", "vigente_desde", "version", "valor"
)
INSERT INTO "core"."bitacora_superacceso" ("usuario_id", "empresa_id", "accion", "detalle")
SELECT u."id", NULL, 'planilla.parametro_agregado',
	jsonb_build_object('tabla', 'planilla.parametros_legales', 'clave', n."clave", 'vigenteDesde', n."vigente_desde", 'version', n."version", 'valor', n."valor"::text)
FROM nuevas n
CROSS JOIN (SELECT "id" FROM "core"."usuarios" WHERE "es_superacceso" ORDER BY "creado_en" LIMIT 1) u;--> statement-breakpoint

-- 2. La regla de la protección se decide al final de la terminación, cuando la relación ya quedó terminada en la fecha de fin
-- (la función también la mira si terminó ese mismo día). La autorización judicial vale desde que quedó firme: la función dice si hay autorización y si la fecha de fin es anterior a ella.
DROP FUNCTION planilla.personas_con_proteccion(uuid[], date);--> statement-breakpoint
CREATE FUNCTION planilla.personas_con_proteccion(trabajadores uuid[], fecha date)
RETURNS TABLE (trabajador_id uuid, proteccion_id uuid, autorizada boolean, autorizacion_posterior boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT p.trabajador_id, p.id, (p.juzgado IS NOT NULL),
         (p.juzgado IS NOT NULL AND p.fecha_de_autorizacion > fecha)
    FROM planilla.protecciones_de_maternidad p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.trabajador_id = ANY (trabajadores)
     AND p.anulada_en IS NULL
     AND EXISTS (SELECT 1 FROM planilla.relaciones_laborales r WHERE r.id = p.relacion_id AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin = fecha))
     AND p.fecha_de_aviso <= fecha
     AND (least(p.fecha_fin_de_proteccion, p.fecha_fin_de_lactancia) IS NULL
          OR least(p.fecha_fin_de_proteccion, p.fecha_fin_de_lactancia) >= fecha);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.personas_con_proteccion(uuid[], date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.personas_con_proteccion(uuid[], date) TO arrancar_app;
