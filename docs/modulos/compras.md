# Módulo `compras` — se muestra como **Órdenes de compra**

Lo que se pide a los proveedores. Apagado de fábrica. El diseño aprobado, con sus reglas, tablas, permisos y pasos, es
[planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md](planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md); aquí solo va lo que ya está
programado. Depende de `terceros` y `libro-de-compras`; usa las tablas de `inventarios`.

## Programado

| Qué | API (`/api/compras/ordenes`) | Permiso |
|---|---|---|
| Lista, una orden y sus copias | `GET`, `GET /:id`, `GET /:id/versiones` | `ver` |
| Crear en borrador y corregir | `POST`, `PUT /:id` (con la `revision` que se vio) | `crear`, `editar`, y `ver-precios` |
| Enviar (número, copia y vigente) | `POST /:id/enviar` (con la `revision` que se vio) | `enviar` |
| Cerrar lo pendiente y anular, con motivo | `POST /:id/cerrar`, `POST /:id/anular` | `cerrar`, `anular` |
| Eliminar un borrador sin número (cerrar, anular y eliminar piden la `revision`) | `DELETE /:id` | `eliminar` |
| Lo que se puede elegir al pedir, y lo ya pedido a un proveedor | `GET /opciones`, `GET /anteriores?proveedorId=` | `ver` |
| La orden en PDF | `GET /:id/pdf` | `ver` |
| El mensaje y a quién mandarlo (solo vigente) | `GET /:id/envio` | `enviar` |
| Correo con el PDF a direcciones guardadas | `POST /:id/correo` | `enviar` y `ver-precios` |
| Dejar de esperar lo que falta de una línea | `POST /:id/lineas/:lineaId/cerrar` | `cerrar` |
| Lo que falta por llegar, anotar lo llegado y verlo | `GET /:id/por-recibir`, `POST` y `GET /:id/recepciones` | `compras.recepciones.crear` (y `ordenes.ver`), `.ver` |
| Anular un recibo | `POST /api/compras/recepciones/:id/anular` | `compras.recepciones.anular` |
| Lo facturado de una orden y su cotejo | `GET /:id/facturas` | `compras.facturas.ver` |
| Facturas por ligar, ligar y desligar | `GET /api/compras/facturas/por-ligar`, `POST /api/compras/facturas/:documentoId/ligas`, `POST /api/compras/facturas/ligas/:ligaId/anular` | `compras.facturas.ligar` y `ver-precios` |
| Cotejo de un documento | `GET /api/compras/facturas/:documentoId/cotejo` | `compras.facturas.ver` |
| Aceptar diferencias con motivo | `POST /api/compras/facturas/:documentoId/aceptar-diferencias` | `compras.facturas.aceptar-diferencias` y `ver-precios` |
| Ligar en bodega lo que llegó después de ligar la factura | `POST /api/compras/facturas/ligas/:ligaId/bodega` | `compras.facturas.ligar` y `ver-precios` |
| Reportes y su Excel (`ordenes`, `sin-factura`, `diferencias`, `sin-orden`) | `GET /api/compras/reportes/:reporte`, `GET …/:reporte/exportar` | `compras.reportes.ver`, `.exportar` |

Pantallas (cliente, menú «Órdenes de compra», en Operación): lista, «Pedir a un proveedor» (también corregir y «Pedir
otra vez»), ficha, «Enviar al proveedor», «Anotar lo que llegó» y «Llegó la factura»; en Reportes, «Reportes de
órdenes» (pantalla, impresión y Excel).

### Reportes

| Reporte | Qué trae | Además pide |
|---|---|---|
| Pedido, recibido y facturado | Una fila por cosa pedida: lo que falta por llegar, lo atrasado o todas las órdenes por fecha | |
| Recibido sin factura | Lo recibido, sin lo devuelto con nota de crédito, que ninguna factura ligada cobra. Con Inventarios, sin lo de bodega (lo dicen sus reportes) | |
| Diferencias aceptadas | Por fecha de aceptación, con motivo, quién y si era de su propia orden | `compras.facturas.ver` |
| Compras sin orden | Documentos del Libro, por fecha de emisión, sin orden o con solo una parte | `libro-de-compras.documentos.ver` |

Los montos solo salen para quien tiene `compras.ordenes.ver-precios`. Lo que se ve respeta la localidad de quien
pregunta.

### Lo que otros módulos preguntan

`compras.pedido_por_llegar` (mediador): lo de las órdenes enviadas que aún no llega, sumado por producto y unidad en que
se pidió. Es lo que restará «Hay que comprar» cuando exista; nadie lo pregunta todavía.

`compras.pedido_por_rubro` (mediador): lo que sigue como pedido de cada línea enviada, para Presupuestos. Y con
Presupuestos, `GET /ordenes/:ordenId/presupuesto` (`compras.ordenes.ver` y `ver-precios`) dice en qué rubro se pasa:
solo avisa.

La `revision` sube con cada escritura (también en borrador y al enviar) y no es la `version`, que numera las copias
de lo enviado. Con una revisión vieja se responde 409 `orden_cambiada`.

## Reglas que también garantiza la base

- Una orden nace en borrador y sin número; lo numerado no se elimina.
- Fuera del borrador, sus datos solo cambian subiendo la versión; cerrada o anulada, ya no cambia.
- Las líneas solo se reemplazan en borrador o en una versión nueva que todavía no tiene copia.
- Las copias de versiones solo se agregan.
- Solo se recibe de una orden vigente; un recibo no se borra ni se cambia, solo se anula; con recibos vigentes la orden no
  se anula.

## Tablas (esquema `compras`)

`ordenes`, `lineas_de_ordenes`, `versiones_de_ordenes`, `recepciones`, `lineas_de_recepciones`, `facturas_de_ordenes`,
`excepciones`. Las de autorizaciones y topes llegan con D1. Las ligas y excepciones no se borran: se sueltan o apagan.
Lo que cruza localidades (lo ya ligado, las cifras del cotejo) sale de funciones `security definer` que no entregan
número, proveedor ni nombres.
