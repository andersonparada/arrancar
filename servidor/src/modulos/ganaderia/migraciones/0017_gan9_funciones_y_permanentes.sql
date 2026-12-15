-- GAN-9: auditoría permanente y funciones `security definer` de las compras y ventas de ganado (`diseno-ganaderia.md`
-- §5.15, §5.16 y §11.2). Las funciones corren como el dueño, con `search_path` vacío, y la empresa sale de
-- `app.empresa_id` (la fija la unidad de trabajo), nunca de un parámetro: las escuchas de los libros llegan con la
-- RLS de quien anula el documento, que puede no tener la finca de la compra o de la venta.

INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('ganaderia.bajas', 'Soporte de la deducción de pérdidas y del informe de inventarios: anular una baja devuelve existencias (dictamen §3.5 y §3.7)'),
  ('ganaderia.compras', 'Soporte del costo de compra del ganado y de las existencias: anular una compra elimina animales'),
  ('ganaderia.ventas', 'Soporte de las ventas de ganado y de su documento: anular una venta devuelve animales al hato'),
  ('ganaderia.documentos', 'Quitar un acta o una denuncia destruye el soporte de la deducción de pérdidas y de la excepción del IVA')
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- La compra vigente a la que está ligado el documento del libro (nulo si ninguna). Solo ids y números, ningún monto.
CREATE OR REPLACE FUNCTION ganaderia.compra_vigente_del_documento(documento uuid)
RETURNS TABLE (compra_id uuid, numero integer, anio_de_numero integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT DISTINCT c.id, c.numero, c.anio_de_numero
    FROM ganaderia.lineas_de_compras l
    JOIN ganaderia.compras c ON c.id = l.compra_id AND c.empresa_id = l.empresa_id
   WHERE l.documento_de_compra_id = documento
     AND l.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND c.estado = 'vigente'
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.compra_vigente_del_documento(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.compra_vigente_del_documento(uuid) TO arrancar_app;--> statement-breakpoint

-- Marca «documento anulado» en las ventas vigentes ligadas a ese documento (no las anula: el ganado ya salió). Solo
-- toca `documento_anulado`, `documento_anulado_en` y el sello; devuelve los ids marcados. Idempotente.
CREATE OR REPLACE FUNCTION ganaderia.marcar_documento_de_venta_anulado(modulo text, documento uuid)
RETURNS SETOF uuid
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
  UPDATE ganaderia.ventas v
     SET documento_anulado = true,
         documento_anulado_en = now(),
         actualizado_en = now(),
         actualizado_por = nullif(current_setting('app.usuario_id', true), '')::uuid
   WHERE v.modulo_del_documento = modulo
     AND v.documento_de_venta_id = documento
     AND v.estado = 'vigente'
     AND NOT v.documento_anulado
     AND v.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
  RETURNING v.id
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.marcar_documento_de_venta_anulado(text, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.marcar_documento_de_venta_anulado(text, uuid) TO arrancar_app;
