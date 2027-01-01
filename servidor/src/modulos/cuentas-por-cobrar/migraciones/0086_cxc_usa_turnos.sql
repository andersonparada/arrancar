-- PRO-8g: Contabilidad pide la cuenta de «Caja de los turnos de venta» como faltante a quien vende con turnos.
--
-- Quien lleva los enlaces contables puede no tener asignada ninguna caja, y `cajas` se ve por usuario. Por eso la
-- pregunta corre como el dueño (`security definer`, sin RLS), con `search_path` vacío; la empresa sale de
-- `app.empresa_id` y solo responde sí o no.
CREATE FUNCTION cuentas_por_cobrar.usa_turnos_de_caja()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1 FROM cuentas_por_cobrar.cajas c
     WHERE c.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND c.clase = 'con_turno'
       AND c.activa
  )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.usa_turnos_de_caja() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.usa_turnos_de_caja() TO arrancar_app;
