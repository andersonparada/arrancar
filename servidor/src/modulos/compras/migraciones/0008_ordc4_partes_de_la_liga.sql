-- ORD-C4: una liga se deshace entera. Cuántas partes vigentes tiene en toda la empresa, para rechazar que la desligue
-- quien no las ve todas. Solo cuenta: no dice de qué orden son.
CREATE FUNCTION "compras"."partes_vigentes_de_la_liga"(la_liga uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT count(*)::integer FROM compras.facturas_de_ordenes f
  WHERE f.liga_id = la_liga AND f.vigente
    AND f.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "compras"."partes_vigentes_de_la_liga"(uuid) FROM public;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "compras"."partes_vigentes_de_la_liga"(uuid) TO arrancar_app;
