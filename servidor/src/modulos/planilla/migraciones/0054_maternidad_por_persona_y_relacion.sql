-- PL-EL, §34.17 (2026-12-16): la protección sigue a la persona dentro de la empresa y la autorización, a su relación.

-- 1. La búsqueda es por persona: cuenta cualquier registro no anulado que proteja en la fecha de fin, sea de la relación
-- vigente, de la que termina ese día o de una anterior (reingreso). La autorización judicial solo cuenta si es de un registro
-- de la relación que se termina (la vigente o la que terminó ese día), con fecha firme no posterior a la de fin.
CREATE OR REPLACE FUNCTION planilla.personas_con_proteccion(trabajadores uuid[], fecha date)
RETURNS TABLE (trabajador_id uuid, proteccion_id uuid, autorizada boolean, autorizacion_posterior boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT p.trabajador_id, p.id,
         (p.juzgado IS NOT NULL AND EXISTS (SELECT 1 FROM planilla.relaciones_laborales r WHERE r.id = p.relacion_id AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin = fecha))),
         (p.juzgado IS NOT NULL AND p.fecha_de_autorizacion > fecha AND EXISTS (SELECT 1 FROM planilla.relaciones_laborales r WHERE r.id = p.relacion_id AND (r.fecha_de_fin IS NULL OR r.fecha_de_fin = fecha)))
    FROM planilla.protecciones_de_maternidad p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.trabajador_id = ANY (trabajadores)
     AND p.anulada_en IS NULL
     AND p.fecha_de_aviso <= fecha
     AND (least(p.fecha_fin_de_proteccion, p.fecha_fin_de_lactancia) IS NULL
          OR least(p.fecha_fin_de_proteccion, p.fecha_fin_de_lactancia) >= fecha);
$$;--> statement-breakpoint

-- 2. Eliminar la ficha: devuelve los ids de los registros (anulados o vencidos también), nunca fechas, para el rastro del intento.
CREATE OR REPLACE FUNCTION planilla.personas_con_registro_de_maternidad(trabajadores uuid[])
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT p.id
    FROM planilla.protecciones_de_maternidad p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.trabajador_id = ANY (trabajadores);
$$;
