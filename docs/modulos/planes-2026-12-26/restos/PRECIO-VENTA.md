# PRECIO-VENTA: lo anotado que no se programó

- La autorización de una rebaja queda ligada a la caja, la clave y el monto, no al producto. La auditoría deja las líneas reales y quién
  autorizó. Mejora: que el servidor calcule las rebajas y ligue la huella a producto, cantidad y precio, como con los lotes vencidos.
- La lista de rebajas que ve quien autoriza la arma el cliente; la entrada «autorizar» guarda solo el monto.
- Un precio y una cantidad absurdos pueden pasar de `numeric(14,2)` y dar un 500. Ya pasaba con el precio del producto.
- Faltan pruebas por la API: producto con precio cero, línea de menú con otro precio, descuento en una línea y rebaja en otra, «Venta con
  factura» que recibe `precioAlVender`, lote vencido con precio escrito, reporte sin `ver-control`, IVA separado en régimen general.
- `preciosConIva` solo se prueba como sí o no, sin un caso por régimen.
- No existe el paso de una venta sin factura a factura; la unidad de medida no se copia a la línea; la devolución no dice que el precio
  fue escrito.

## Del recorrido en celular (2026-12-27)

En PRECIO-VENTA-2: producto sin precio normal, venta de animales sin existencia, y venta doble al cambiar algo después de perder la señal.

- Con una devolución parcial, el reporte cuenta el alza completa. El Excel dice «volvio». El rechazo por pasar del máximo no dice qué
  producto ni cuál es el mínimo.
- Sin probar: lote vencido y menú con precio escrito en pantalla, venta mixta, arqueo del turno, IVA separado en la partida, impresión de
  80 mm.
