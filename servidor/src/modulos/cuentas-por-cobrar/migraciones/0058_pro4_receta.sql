-- PRO-4: lo que se hace al momento de venderlo también tiene mercadería por salir (un pedido sin entregar).
CREATE OR REPLACE FUNCTION cuentas_por_cobrar.empresas_con_mercaderia_sin_salir(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(DISTINCT v.empresa_id)::int
    FROM core.empresas e
    JOIN cuentas_por_cobrar.ventas v ON v.empresa_id = e.id
    JOIN cuentas_por_cobrar.lineas_de_venta l ON l.venta_id = v.id AND l.empresa_id = v.empresa_id
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND v.estado = 'vigente'
     AND (l.estado_de_descarga = 'pendiente' OR (v.entrega = 'pendiente' AND l.descarga <> 'ninguna'))
$$;
--> statement-breakpoint
-- PRO-4: cuenta las empresas de la cuenta de la transaccion que venden algo que se hace al momento, para no apagar
-- Recetas y produccion. Solo devuelve un numero.
CREATE FUNCTION cuentas_por_cobrar.empresas_que_venden_por_receta(cuenta uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
SET row_security = off
AS $$
  SELECT count(*)::int
    FROM core.empresas e
   WHERE e.cuenta_id = cuenta
     AND e.cuenta_id = nullif(current_setting('app.cuenta_id', true), '')::uuid
     AND (
       EXISTS (SELECT 1 FROM cuentas_por_cobrar.productos p
                WHERE p.empresa_id = e.id AND p.activo AND p.descarga = 'receta')
       OR EXISTS (SELECT 1 FROM cuentas_por_cobrar.ventas v
                    JOIN cuentas_por_cobrar.lineas_de_venta l ON l.venta_id = v.id AND l.empresa_id = v.empresa_id
                   WHERE v.empresa_id = e.id AND v.estado = 'vigente' AND l.descarga = 'receta'
                     AND (l.estado_de_descarga = 'pendiente' OR v.entrega = 'pendiente'))
     )
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION cuentas_por_cobrar.empresas_que_venden_por_receta(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION cuentas_por_cobrar.empresas_que_venden_por_receta(uuid) TO arrancar_app;
