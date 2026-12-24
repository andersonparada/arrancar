-- PL-EMB-1, cierre (docs/modulos/diseno-planilla.md §43.14): el rechazo de una devolución con fecha anterior dice desde
-- cuándo se puede, y un embargo no cambia de persona ni de clase (soltaría lo que la orden frena sin segunda persona).

GRANT EXECUTE ON FUNCTION planilla.fecha_minima_de_devolucion(uuid, numeric) TO arrancar_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION planilla.proteger_autoria_de_embargo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, planilla, pg_temp
AS $$
BEGIN
  IF NEW.clase IS DISTINCT FROM OLD.clase OR NEW.trabajador_id IS DISTINCT FROM OLD.trabajador_id
     OR NEW.creado_por IS DISTINCT FROM OLD.creado_por OR NEW.creado_en IS DISTINCT FROM OLD.creado_en THEN
    RAISE EXCEPTION 'autoria_de_embargo_fija' USING ERRCODE = 'AR010';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION planilla.proteger_autoria_de_embargo() FROM PUBLIC;
