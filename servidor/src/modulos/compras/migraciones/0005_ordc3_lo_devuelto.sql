-- ORD-C3: la entrada a bodega guarda como origen la línea de la ORDEN, no el renglón del recibo; con varios recibos de
-- la misma línea, el documento de la entrada dice de cuál es. Antes la función no encontraba nada devuelto.
CREATE OR REPLACE FUNCTION "compras"."devuelto_de_las_ordenes"(las_ordenes uuid[])
RETURNS TABLE (linea_id uuid, cantidad numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT lr.linea_de_orden_id,
    round(sum(lr.cantidad * abs(salida.cantidad) / abs(entrada.cantidad)), 4)
  FROM compras.recepciones r
  JOIN compras.lineas_de_recepciones lr ON lr.recepcion_id = r.id
  JOIN inventarios.movimientos entrada ON entrada.documento_id = r.documento_de_inventario_id
    AND entrada.linea_de_origen_id = lr.linea_de_orden_id AND entrada.vigente
    AND entrada.tipo = 'entrada' AND entrada.empresa_id = r.empresa_id
  JOIN inventarios.movimientos salida ON salida.movimiento_de_origen_id = entrada.id AND salida.vigente
    AND salida.tipo = 'salida'
  JOIN inventarios.documentos d ON d.id = salida.documento_id AND d.estado = 'vigente'
    AND d.clase = 'devolucion_por_facturar'
  WHERE r.orden_id = ANY (las_ordenes) AND r.estado = 'vigente'
    AND r.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  GROUP BY lr.linea_de_orden_id
$$;
