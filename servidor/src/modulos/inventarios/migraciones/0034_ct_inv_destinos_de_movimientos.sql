-- A donde fue cada movimiento (CT-INV-b). La clase y el destino estan en `documentos`, que tiene alcance por bodega, y
-- un recalculo toca salidas de todas las bodegas: sin esta funcion, quien ve una sola no sabria a que cuenta va su
-- diferencia ni que toca una obra. Da solo lo necesario para la cuenta, de la empresa activa (app.empresa_id, nunca un
-- parametro) y tambien de los anulados: ni bodega, ni lote, ni cantidad, ni costo, ni textos.
CREATE FUNCTION inventarios.destinos_de_movimientos(p_movimientos uuid[])
RETURNS TABLE (
  movimiento_id uuid,
  documento_id uuid,
  clase text,
  fecha date,
  tipo_de_inventario text,
  destino text,
  causa text,
  con_soporte boolean,
  concepto_de_gasto_id uuid,
  localidad_id uuid,
  departamento_id uuid,
  activo_fijo_id uuid,
  modulo_de_origen text,
  vigente boolean,
  uso_de_la_obra text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, inventarios
AS $$
  SELECT m.id, m.documento_id, d.clase, m.fecha, m.tipo_de_inventario, d.destino, coalesce(d.causa, l.causa),
         l.con_soporte, d.concepto_de_gasto_id, d.localidad_id, d.departamento_id, d.activo_fijo_id,
         d.modulo_de_origen, (m.vigente AND d.estado = 'vigente'), d.uso_de_la_obra
    FROM inventarios.movimientos m
    JOIN inventarios.documentos d ON d.id = m.documento_id
    LEFT JOIN inventarios.lineas_de_ajuste l ON l.movimiento_id = m.id
   WHERE m.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND m.id = ANY (p_movimientos);
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION inventarios.destinos_de_movimientos(uuid[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION inventarios.destinos_de_movimientos(uuid[]) TO arrancar_app;
