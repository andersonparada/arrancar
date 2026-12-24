-- PL-DIA-6b: completar precios pendientes (`diseno-dia-de-la-cuadrilla.md` §8.4). Quien pone un precio completa lo que ve;
-- de lo demás solo se le dice cuánto queda, sin decir de qué finca ni de quién.
CREATE FUNCTION planilla.renglones_sin_precio(p_forma uuid, p_desde date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, planilla, pg_temp
AS $$
  SELECT count(*)::integer
    FROM planilla.renglones_del_dia r
    JOIN planilla.tarjetas_del_dia t ON t.id = r.tarjeta_id
    JOIN planilla.dias_de_cuadrilla d ON d.id = r.dia_id
   WHERE r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid AND r.vigente AND r.precio_pendiente
     AND NOT r.usa_jornal_de_la_persona AND t.forma_de_labor_id = p_forma AND d.estado = 'vigente' AND d.fecha >= p_desde;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.renglones_sin_precio(uuid, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.renglones_sin_precio(uuid, date) TO arrancar_app;
