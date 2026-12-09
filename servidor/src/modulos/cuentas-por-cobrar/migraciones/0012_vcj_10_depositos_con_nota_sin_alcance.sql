-- VCJ-10: qué notas de Bancos ya respaldan un depósito de caja, sin el alcance de cajas.
--
-- `movimientos_de_caja` solo se ve en las cajas asignadas al usuario; quien confirma un depósito o cambia una nota en
-- Bancos puede no tener la caja de otro depósito, y con la política por alcance vería la nota como libre. Por eso la
-- consulta corre como el dueño (`security definer`, sin RLS), con `search_path` vacío; la empresa sale de
-- `app.empresa_id` (la fija la unidad de trabajo), nunca de un parámetro, y solo devuelve la nota y el número del
-- depósito: no muestra turnos, montos ni cajas. Con `nota` nula devuelve todas las de la empresa.
CREATE FUNCTION cuentas_por_cobrar.depositos_de_caja_con_nota(nota uuid DEFAULT NULL)
RETURNS TABLE (movimiento_de_banco_id uuid, numero integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT m.movimiento_de_banco_id, m.numero
    FROM cuentas_por_cobrar.movimientos_de_caja m
   WHERE m.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND m.movimiento_de_banco_id IS NOT NULL
     AND (nota IS NULL OR m.movimiento_de_banco_id = nota)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.depositos_de_caja_con_nota(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.depositos_de_caja_con_nota(uuid) TO arrancar_app;
