-- PL-EL (docs/modulos/diseno-planilla.md §34 y la respuesta del representante del 2026-12-16): lo que Drizzle no expresa de
-- la protección por embarazo y lactancia. Corre como el dueño de la base. Es un dato de salud: la tabla solo responde con
-- `app.datos_sensibles = 'si'` (política restrictiva), y estas funciones `security definer` son lo único que la terminación y
-- la ficha usan sin esa variable: la empresa sale de `app.empresa_id`, nunca de un parámetro, y devuelven solo ids y un
-- sí o un no (nunca fechas, juzgado ni expediente). Se llaman después de comprobar la persona con la seguridad por filas.

-- ¿Qué protecciones rigen en la fecha para estas personas (en su relación vigente), y tienen ya la autorización judicial anotada?
CREATE FUNCTION planilla.personas_con_proteccion(trabajadores uuid[], fecha date)
RETURNS TABLE (trabajador_id uuid, proteccion_id uuid, autorizada boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT p.trabajador_id, p.id, (p.juzgado IS NOT NULL)
    FROM planilla.protecciones_de_maternidad p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.trabajador_id = ANY (trabajadores)
     AND p.anulada_en IS NULL
     AND EXISTS (SELECT 1 FROM planilla.relaciones_laborales r WHERE r.id = p.relacion_id AND r.fecha_de_fin IS NULL)
     AND p.fecha_de_aviso <= fecha
     AND (least(p.fecha_fin_de_proteccion, p.fecha_fin_de_lactancia) IS NULL
          OR least(p.fecha_fin_de_proteccion, p.fecha_fin_de_lactancia) >= fecha);
$$;--> statement-breakpoint

-- ¿Quiénes de estas personas tienen algún registro, aunque esté anulado o vencido? (la ficha con registro no se elimina)
CREATE FUNCTION planilla.personas_con_registro_de_maternidad(trabajadores uuid[])
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT DISTINCT p.trabajador_id
    FROM planilla.protecciones_de_maternidad p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.trabajador_id = ANY (trabajadores);
$$;--> statement-breakpoint

-- Cuando la persona cambia de condición, sus protecciones pasan a la localidad y al grupo nuevos (como la ficha, las
-- relaciones y los descuentos): la localidad ya la corrige la llave compuesta; el paso de «sin grupo» a un grupo, esta función.
CREATE FUNCTION planilla.ubicar_protecciones_de(trabajador uuid, localidad uuid, grupo uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  UPDATE planilla.protecciones_de_maternidad p
     SET localidad_id = localidad, grupo_de_pago_id = grupo
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.trabajador_id = trabajador
     AND (p.localidad_id <> localidad OR p.grupo_de_pago_id IS DISTINCT FROM grupo);
$$;--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION planilla.personas_con_proteccion(uuid[], date) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.personas_con_registro_de_maternidad(uuid[]) FROM PUBLIC;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.ubicar_protecciones_de(uuid, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.personas_con_proteccion(uuid[], date) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.personas_con_registro_de_maternidad(uuid[]) TO arrancar_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.ubicar_protecciones_de(uuid, uuid, uuid) TO arrancar_app;--> statement-breakpoint

-- Todo cambio y toda lectura del embarazo y la lactancia quedan en la auditoría y no se depuran mientras exista la empresa:
-- el registro es la prueba de la empresa en un juicio de reinstalación (CT arts. 151 c y 153).
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.embarazo-y-lactancia', 'El aviso de embarazo o lactancia y lo decidido al terminar la relación prueban la inamovilidad (CT arts. 151 c y 153); su rastro se conserva mientras exista la empresa')
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- La cifra de la ley (versión 1, vigente desde 2026-01-01), con su rastro en la bitácora de soporte como las que carga soporte.
-- La empresa puede alargar la propuesta (`planilla.lactancia.meses_propuestos`) pero nunca acortarla.
WITH nuevas AS (
	INSERT INTO "planilla"."parametros_legales" ("clave", "vigente_desde", "version", "valor", "fuente") VALUES
		('lactancia_meses', '2026-01-01', 1, 10.0000, 'Código de Trabajo, art. 153: diez meses de lactancia (por cotejar con el DCA si corren desde el parto o desde el regreso a las labores)')
	RETURNING "clave", "vigente_desde", "version", "valor"
)
INSERT INTO "core"."bitacora_superacceso" ("usuario_id", "empresa_id", "accion", "detalle")
SELECT u."id", NULL, 'planilla.parametro_agregado',
	jsonb_build_object('tabla', 'planilla.parametros_legales', 'clave', n."clave", 'vigenteDesde', n."vigente_desde", 'version', n."version", 'valor', n."valor"::text)
FROM nuevas n
CROSS JOIN (SELECT "id" FROM "core"."usuarios" WHERE "es_superacceso" ORDER BY "creado_en" LIMIT 1) u;
