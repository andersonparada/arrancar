-- «Agregar algo no previsto»: en un presupuesto aprobado solo entra un renglón nuevo con original en cero (su dinero
-- llega como ampliación o traslado, que ya deja su rastro). Lo demás de lo aprobado sigue sin reescribirse.
CREATE OR REPLACE FUNCTION "presupuestos"."proteger_renglon"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  del_renglon uuid[];
  permitidos text[] := ARRAY['borrador'];
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN
    del_renglon := ARRAY[NEW.presupuesto_id];
    IF NEW.monto_original = 0 THEN
      permitidos := ARRAY['borrador', 'aprobado'];
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    del_renglon := ARRAY[OLD.presupuesto_id];
  ELSE
    del_renglon := ARRAY[OLD.presupuesto_id, NEW.presupuesto_id];
  END IF;
  PERFORM 1 FROM presupuestos.presupuestos p WHERE p.id = ANY (del_renglon) FOR SHARE;
  IF EXISTS (
    SELECT 1 FROM presupuestos.presupuestos p WHERE p.id = ANY (del_renglon) AND p.estado <> ALL (permitidos)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'presupuesto_no_editable';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
