-- CU-7: la carencia de un ciclo se lee sin el alcance de bodegas de las aplicaciones. Quien no ve la bodega de un
-- insumo aplicado no puede, por eso, cosechar antes de que pase la carencia (inocuidad; `cultivos.carencia.bloquear_cosecha`).
-- Solo devuelve la fecha máxima de las aplicaciones vigentes del ciclo, de la empresa activa.
CREATE OR REPLACE FUNCTION cultivos.carencia_del_ciclo(ciclo uuid)
RETURNS date
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT max(a.carencia_hasta) FROM cultivos.aplicaciones a
   WHERE a.ciclo_id = ciclo AND a.estado = 'vigente'
     AND a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION cultivos.carencia_del_ciclo(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cultivos.carencia_del_ciclo(uuid) TO arrancar_app;
