-- Factura electrónica C5: a nombre de quién sale la factura se corrige solo mientras la venta no la tiene. El permiso
-- por columna no mira el estado, así que lo cuida este disparador.
CREATE FUNCTION cuentas_por_cobrar.proteger_receptor_de_venta() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF old.estado <> 'vigente' OR old.estado_fiscal NOT IN ('por_certificar', 'rechazado') THEN
    RAISE EXCEPTION 'El receptor de una venta con factura o anulada no se cambia' USING ERRCODE = 'check_violation';
  END IF;
  RETURN new;
END $$;
--> statement-breakpoint
CREATE TRIGGER proteger_receptor_de_venta BEFORE UPDATE ON cuentas_por_cobrar.ventas
  FOR EACH ROW WHEN (
    (old.clase_de_receptor, old.nit_receptor, old.nombre_del_receptor, old.nombre_del_cliente)
    IS DISTINCT FROM (new.clase_de_receptor, new.nit_receptor, new.nombre_del_receptor, new.nombre_del_cliente)
  )
  EXECUTE FUNCTION cuentas_por_cobrar.proteger_receptor_de_venta();
