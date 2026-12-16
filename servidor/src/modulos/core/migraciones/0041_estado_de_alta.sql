-- AY-9 (docs/modulos/diseno-ayuda.md, S-13): la guía de soporte «Alta de un cliente» pregunta, por cuenta, qué
-- configuración requerida tienen definida sus empresas activas. `core.configuraciones` no tiene RLS por cuenta, así que
-- el candado va aquí: la función exige superacceso en la transacción (`core.transaccion_de_superacceso()`) y nunca
-- entrega valores, solo si la clave tiene alguno (en la empresa o en la cuenta; la instalación la suma la aplicación).
-- Un valor nulo o una cadena vacía cuenta como no definido. Sin superacceso lanza 42501; jamás devuelve vacío.
CREATE FUNCTION core.estado_de_alta_de_la_cuenta(cuenta uuid, claves text[])
RETURNS TABLE (empresa_id uuid, clave text, definida boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, core, pg_temp
AS $$
BEGIN
  IF NOT core.transaccion_de_superacceso() THEN
    RAISE EXCEPTION 'Solo el superacceso puede consultar el estado de alta de una cuenta.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT e.id, k.clave, EXISTS (
    SELECT 1 FROM core.configuraciones c
    WHERE c.clave = k.clave
      AND c.valor NOT IN ('null'::jsonb, '""'::jsonb)
      AND ((c.nivel = 'empresa' AND c.empresa_id = e.id) OR (c.nivel = 'cuenta' AND c.cuenta_id = e.cuenta_id))
  )
  FROM core.empresas e
  CROSS JOIN unnest(claves) AS k(clave)
  WHERE e.cuenta_id = cuenta AND e.activa
  ORDER BY e.id, k.clave;
END
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION core.estado_de_alta_de_la_cuenta(uuid, text[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION core.estado_de_alta_de_la_cuenta(uuid, text[]) TO arrancar_app;
