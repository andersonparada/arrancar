-- PL-CT, P-14: una linea contable puede ser una lectura reservada (el beneficiario de un embargo). Esta funcion dice si
-- quien lee tiene el permiso que levanta la reserva: la unidad de trabajo fija `app.lecturas_reservadas` con los
-- permisos de lectura reservada del usuario (nunca un parametro de la consulta). Sin permiso exigido, la linea es abierta.
CREATE FUNCTION contabilidad.puede_ver_reserva(p_permiso text)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT p_permiso IS NULL
      OR p_permiso = ANY (string_to_array(coalesce(current_setting('app.lecturas_reservadas', true), ''), ','));
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.puede_ver_reserva(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION contabilidad.puede_ver_reserva(text) TO arrancar_app;
