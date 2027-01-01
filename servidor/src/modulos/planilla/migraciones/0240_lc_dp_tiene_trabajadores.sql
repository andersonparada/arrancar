-- LC-DP-11 (QA-21, punto 7): si la empresa tiene algún trabajador, sin alcance y sin contar cuántos: sin ninguno, Planilla
-- no dice nada en la revisión de la carga, el cierre de mes ni las cuadraturas. Toma la empresa de la transacción.
CREATE FUNCTION planilla.hay_trabajadores()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM planilla.trabajadores t
     WHERE t.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  );
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.hay_trabajadores() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.hay_trabajadores() TO arrancar_app;
