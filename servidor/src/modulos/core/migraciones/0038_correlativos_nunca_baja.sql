-- Un correlativo solo sube (diseno-ventas-y-caja.md, 25.11): ningun modulo puede devolver una serie a un
-- numero ya entregado. El SQLSTATE propio AR001 lo traduce cada modulo que quiera un error de negocio.
CREATE OR REPLACE FUNCTION core.correlativos_nunca_baja() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.siguiente < OLD.siguiente THEN
    RAISE EXCEPTION 'El correlativo % no puede bajar de % a %.', OLD.clave, OLD.siguiente, NEW.siguiente
      USING ERRCODE = 'AR001';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER correlativos_nunca_baja
BEFORE UPDATE ON core.correlativos
FOR EACH ROW EXECUTE FUNCTION core.correlativos_nunca_baja();
