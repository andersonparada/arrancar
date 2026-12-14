-- CU-7: lo cosechado que cuenta en la producción de un ciclo se lee sin el alcance de bodegas, para que el costo
-- provisional de una cosecha no dependa de las bodegas que ve quien la registra. Solo devuelve una suma, de la
-- empresa activa, de las cosechas vigentes.
CREATE OR REPLACE FUNCTION cultivos.cosechado_del_ciclo(ciclo uuid)
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(sum(r.cantidad), 0)::numeric(14,4) FROM cultivos.renglones_de_cosecha r
   JOIN cultivos.cosechas c ON c.id = r.cosecha_id
   WHERE c.ciclo_id = ciclo AND c.estado = 'vigente' AND r.cuenta_en_produccion
     AND c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.cosechado_del_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.cosechado_del_ciclo(uuid) TO arrancar_app;
