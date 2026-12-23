-- §37.23, punto 13: la revisión del cierre dice cuántos reintegros siguen por pagar en toda la empresa (sin alcance),
-- solo la cantidad. Toma la empresa de la transacción.
CREATE FUNCTION planilla.reintegros_por_pagar_al(hasta date)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, planilla
AS $$
  SELECT count(*)::integer FROM planilla.abonos_y_reintegros a
   WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND a.estado = 'por_pagar' AND a.fecha <= hasta;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.reintegros_por_pagar_al(date) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.reintegros_por_pagar_al(date) TO arrancar_app;
