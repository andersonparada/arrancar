-- COSTO-ANULADO: a qué destino mandó el cálculo lo trabajado sin siembra y qué dice hoy su labor, para no aprobar un
-- reparto viejo. Como función porque la tarjeta puede ser de una finca que quien aprueba no ve. No devuelve importes.
CREATE FUNCTION planilla.destinos_del_reparto(planilla uuid)
RETURNS TABLE (labor text, destino_de_la_labor text, destino text, modulo_de_rubro text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT DISTINCT l.nombre, l.destino_del_costo, x.destino, x.modulo_de_rubro
    FROM planilla.recibos r
    JOIN planilla.repartos_de_linea x ON x.recibo_id = r.id
    JOIN planilla.tarjetas_del_dia t ON t.id = x.tarjeta_id
    JOIN planilla.formas_de_labor f ON f.id = t.forma_de_labor_id
    JOIN planilla.labores l ON l.id = f.labor_id
   WHERE r.planilla_id = planilla AND r.vigente
     AND r.empresa_id = nullif(pg_catalog.current_setting('app.empresa_id', true), '')::uuid
     AND t.modulo_de_rubro IS NULL
   ORDER BY 1;
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.destinos_del_reparto(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION planilla.destinos_del_reparto(uuid) TO arrancar_app;
