-- Custom SQL migration file, put your code below! ---- FEL-C12: quien cobra o perdona intereses puede no tener la caja de la venta, y la RLS le escondería la nota de débito
-- que ya pidió ese interés. Por eso es `security definer`; solo devuelve los cargos preguntados de su empresa.
CREATE FUNCTION cuentas_por_cobrar.cargos_con_interes_en_nota(cargos uuid[])
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT (n.interes->>'cargoId')::uuid
    FROM cuentas_por_cobrar.notas_de_venta n
   WHERE n.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND n.estado = 'en_tramite'
     AND (n.interes->>'cargoId')::uuid = ANY (cargos)
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.cargos_con_interes_en_nota(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.cargos_con_interes_en_nota(uuid[]) TO arrancar_app;
