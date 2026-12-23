-- PL-CU, revisión de `seguridad` (S-2): las funciones con privilegios terminan su `search_path` en `pg_temp`, para que una
-- tabla temporal no suplante a una de verdad.
ALTER FUNCTION planilla.planillas_de_la_fecha(uuid[], date) SET search_path = pg_catalog, planilla, pg_temp;--> statement-breakpoint
ALTER FUNCTION planilla.jornadas_pendientes_de_la_planilla(uuid) SET search_path = pg_catalog, planilla, pg_temp;--> statement-breakpoint
ALTER FUNCTION planilla.repartos_de_la_planilla(uuid) SET search_path = pg_catalog, planilla, pg_temp;--> statement-breakpoint
ALTER FUNCTION planilla.repartos_en_planilla(uuid[]) SET search_path = pg_catalog, planilla, pg_temp;--> statement-breakpoint
ALTER FUNCTION planilla.proteger_jornada_de_cuadrilla() SET search_path = pg_catalog, planilla, pg_temp;--> statement-breakpoint
ALTER FUNCTION planilla.proteger_asistente_de_jornada() SET search_path = pg_catalog, planilla, pg_temp;--> statement-breakpoint
ALTER FUNCTION planilla.verificar_reparto_de_jornada() SET search_path = pg_catalog, planilla, pg_temp;--> statement-breakpoint

-- S-1: el tope de un día por persona y fecha cuenta lo de todas las localidades, también las que quien anota no ve. Solo
-- devuelve la suma de días de cada persona: ni dónde ni en qué. Quien la llama ya comprobó que ve a la persona. Sin
-- `sin_jornada` no se excluye nada: lo anotado a mano no tiene documento de origen y también cuenta.
CREATE FUNCTION planilla.registrado_en_la_fecha(trabajadores uuid[], dia date, sin_jornada uuid)
RETURNS TABLE (trabajador_id uuid, dias numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT registros.trabajador_id, sum(registros.dias)
    FROM (
      SELECT n.trabajador_id, n.cantidad AS dias
        FROM planilla.novedades n
       WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
         AND n.trabajador_id = ANY (trabajadores)
         AND n.fecha = dia AND n.estado = 'vigente' AND n.clase = 'dias'
         AND (sin_jornada IS NULL OR n.documento_de_origen_id IS DISTINCT FROM sin_jornada)
      UNION ALL
      SELECT a.trabajador_id, a.jornales
        FROM planilla.asistentes_de_jornada a
        JOIN planilla.jornadas_de_cuadrilla j ON j.id = a.jornada_id
       WHERE j.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
         AND a.trabajador_id = ANY (trabajadores)
         AND j.fecha = dia AND a.vigente AND a.se_paga_por IN ('tarea', 'sueldo')
         AND (sin_jornada IS NULL OR a.jornada_id IS DISTINCT FROM sin_jornada)
    ) registros
   GROUP BY registros.trabajador_id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.registrado_en_la_fecha(uuid[], date, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.registrado_en_la_fecha(uuid[], date, uuid) TO arrancar_app;--> statement-breakpoint

-- Las jornadas propias de la cuadrilla anteriores a un día que siguen sin repartir, se vean o no: antes de dar de alta a
-- alguien conviene saberlo. La aplicación nombra solo las que el usuario ve y cuenta las demás.
CREATE FUNCTION planilla.jornadas_anteriores_sin_repartir(cuadrilla uuid, antes date)
RETURNS TABLE (jornada_id uuid, fecha date, personas integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT j.id, j.fecha, j.personas::integer
    FROM planilla.jornadas_de_cuadrilla j
   WHERE j.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND j.cuadrilla_id = cuadrilla AND j.fecha < antes
     AND j.clase = 'propia' AND j.estado = 'vigente' AND j.repartida_en IS NULL
   ORDER BY j.fecha, j.id;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.jornadas_anteriores_sin_repartir(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.jornadas_anteriores_sin_repartir(uuid, date) TO arrancar_app;
