-- PL-EL, §34.18 nº 10 (2026-12-21): la autorización judicial se evalúa registro por registro de la relación que se termina.
-- La función recibe las relaciones que se terminan (en vez de adivinarlas por la fecha de fin) y devuelve, por cada registro que
-- protege en la fecha (de cualquier relación de la persona), si tiene autorización y si esta es de una de esas relaciones, y si
-- quedó firme después de la fecha de fin. La decisión por persona la toma el dominio sin mezclar registros distintos.
DROP FUNCTION planilla.personas_con_proteccion(uuid[], date);--> statement-breakpoint
CREATE FUNCTION planilla.personas_con_proteccion(trabajadores uuid[], fecha date, relaciones uuid[])
RETURNS TABLE (trabajador_id uuid, proteccion_id uuid, autorizada boolean, autorizacion_posterior boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla
AS $$
  SELECT p.trabajador_id, p.id,
         (p.juzgado IS NOT NULL AND p.relacion_id = ANY (relaciones)),
         (p.juzgado IS NOT NULL AND p.relacion_id = ANY (relaciones) AND p.fecha_de_autorizacion > fecha)
    FROM planilla.protecciones_de_maternidad p
   WHERE p.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND p.trabajador_id = ANY (trabajadores)
     AND p.anulada_en IS NULL
     AND p.fecha_de_aviso <= fecha
     AND (least(p.fecha_fin_de_proteccion, p.fecha_fin_de_lactancia) IS NULL
          OR least(p.fecha_fin_de_proteccion, p.fecha_fin_de_lactancia) >= fecha);
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.personas_con_proteccion(uuid[], date, uuid[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.personas_con_proteccion(uuid[], date, uuid[]) TO arrancar_app;
