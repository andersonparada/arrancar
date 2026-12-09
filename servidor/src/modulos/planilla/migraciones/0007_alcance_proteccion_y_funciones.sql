-- PL-3 (docs/modulos/diseno-planilla.md §5.9, §5.10, §5.24 y §22): lo que Drizzle no expresa de trabajadores, relaciones y
-- condiciones. Corre como el dueño de la base.

-- Una persona no tiene dos relaciones laborales traslapadas, ni una relación dos condiciones traslapadas. La fecha de fin
-- nula es «sin fin»: `daterange` con límite superior vacío.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "planilla"."relaciones_laborales" ADD CONSTRAINT "relaciones_laborales_sin_traslape" EXCLUDE USING gist ("trabajador_id" WITH =, daterange("fecha_de_inicio", "fecha_de_fin", '[]') WITH &&);--> statement-breakpoint
ALTER TABLE "planilla"."condiciones" ADD CONSTRAINT "condiciones_sin_traslape" EXCLUDE USING gist ("relacion_id" WITH =, daterange("vigente_desde", "vigente_hasta", '[]') WITH &&);--> statement-breakpoint

-- Quien crea un grupo de pago queda con acceso a él (la función es del core y sirve a cualquier tabla de accesos; no actúa
-- al importar desde Excel ni sin usuario en la transacción).
CREATE TRIGGER asignar_al_creador AFTER INSERT ON "planilla"."grupos_de_pago"
  FOR EACH ROW EXECUTE FUNCTION core.asignar_registro_al_creador('planilla.accesos_a_grupos_de_pago', 'grupo_de_pago_id');--> statement-breakpoint

-- PARA REVISION DE SEGURIDAD (S12): ¿la persona del tercero es trabajador activo de alguna empresa de la cuenta? La cuenta sale
-- de `app.cuenta_id`, nunca de un parámetro; devuelve solo un booleano (ni empresa, ni localidad, ni montos). Terceros la
-- usa para avisar antes de inactivar a una persona que cobra.
CREATE FUNCTION planilla.tercero_con_trabajador_activo(tercero uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.trabajadores t
     WHERE t.tercero_id = tercero
       AND t.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
       AND t.activo
  );
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.tercero_con_trabajador_activo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.tercero_con_trabajador_activo(uuid) TO arrancar_app;--> statement-breakpoint

-- PARA REVISION DE SEGURIDAD (S12, §22 D22-17): aviso `posible_duplicado` del alta rápida. Recibe hasta 200
-- `{ nombres, apellidos, sexo, departamento, municipio }` y devuelve, por posición, solo si algún trabajador de la empresa
-- de la transacción (`app.empresa_id`; aunque esté en una localidad fuera del alcance de quien pregunta) tiene el mismo
-- nombre normalizado, sexo y municipio de vecindad. No dice cuál, ni dónde, ni de quién.
CREATE FUNCTION planilla.posibles_duplicados(personas jsonb)
RETURNS boolean[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
DECLARE
  resultado boolean[];
BEGIN
  IF jsonb_typeof(personas) <> 'array' OR jsonb_array_length(personas) > 200 THEN
    RAISE EXCEPTION 'Se esperaba una lista de hasta 200 personas' USING ERRCODE = '22023';
  END IF;
  SELECT coalesce(array_agg(EXISTS (
           SELECT 1
             FROM planilla.trabajadores w
             JOIN terceros.terceros t ON t.id = w.tercero_id AND t.cuenta_id = w.cuenta_id
            WHERE w.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
              AND w.sexo = p.valor ->> 'sexo'
              AND w.vecindad_departamento_codigo = p.valor ->> 'departamento'
              AND w.vecindad_municipio_codigo = p.valor ->> 'municipio'
              AND core.nombre_normalizado(coalesce(t.nombres, '') || ' ' || coalesce(t.apellidos, ''))
                = core.nombre_normalizado(coalesce(p.valor ->> 'nombres', '') || ' ' || coalesce(p.valor ->> 'apellidos', ''))
         ) ORDER BY p.posicion), ARRAY[]::boolean[])
    INTO resultado
    FROM jsonb_array_elements(personas) WITH ORDINALITY AS p(valor, posicion);
  RETURN resultado;
END;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.posibles_duplicados(jsonb) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.posibles_duplicados(jsonb) TO arrancar_app;--> statement-breakpoint

-- Auditoría permanente (catálogo de la migración 0024 del core): lo que se auditó de trabajadores y condiciones no se
-- depura mientras exista la empresa. Corre como dueño, así que puede escribir en el catálogo del core.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('planilla.trabajadores', 'La ficha laboral, la afiliación al IGSS y la cuenta de pago son lo que sustenta el libro de salarios y lo que se paga, mientras exista la empresa (Código de Trabajo, arts. 61 y 102)'),
  ('planilla.condiciones', 'El salario y los conceptos de cada condición son lo que se paga y lo que pide una inspección laboral, mientras exista la empresa (Código de Trabajo, arts. 61 y 102)')
ON CONFLICT DO NOTHING;
