-- ORD-C5: lo que llega después de ligar deja ligas de bodega posteriores: tampoco se sueltan con alguna vigente.
CREATE OR REPLACE FUNCTION "compras"."soltar_ligas_del_documento"(el_documento uuid, el_motivo text) RETURNS integer
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  la_empresa uuid := nullif(current_setting('app.empresa_id', true), '')::uuid;
  el_usuario uuid := nullif(current_setting('app.usuario_id', true), '')::uuid;
  cuantas integer;
BEGIN
  PERFORM 1 FROM compras.ordenes o WHERE o.empresa_id = la_empresa AND o.id IN (
    SELECT f.orden_id FROM compras.facturas_de_ordenes f
    WHERE f.documento_de_compra_id = el_documento AND f.vigente AND f.empresa_id = la_empresa
  ) ORDER BY o.id FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM compras.facturas_de_ordenes f
    JOIN inventarios.facturas_de_entradas e ON e.estado = 'vigente'
      AND (e.id = f.factura_de_entrada_id OR e.id = ANY (f.ligas_de_bodega_posteriores))
    WHERE f.documento_de_compra_id = el_documento AND f.vigente AND f.empresa_id = la_empresa
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'AR010', MESSAGE = 'orden_no_editable';
  END IF;
  UPDATE compras.ordenes o SET revision = o.revision + 1 WHERE o.estado = 'vigente' AND o.empresa_id = la_empresa
    AND o.id IN (SELECT f.orden_id FROM compras.facturas_de_ordenes f
      WHERE f.documento_de_compra_id = el_documento AND f.vigente);
  UPDATE compras.excepciones x SET vigente = false
    WHERE x.documento_de_compra_id = el_documento AND x.vigente AND x.empresa_id = la_empresa;
  UPDATE compras.facturas_de_ordenes f
    SET vigente = false, soltada_por = el_usuario, soltada_en = now(), motivo_de_soltar = el_motivo,
      actualizado_en = now(), actualizado_por = el_usuario
    WHERE f.documento_de_compra_id = el_documento AND f.vigente AND f.empresa_id = la_empresa;
  GET DIAGNOSTICS cuantas = ROW_COUNT;
  RETURN cuantas;
END;
$$;
