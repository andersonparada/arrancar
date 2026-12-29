# «Ya me dieron la factura» (FAC-LLEGA)

Diseño corto, según el dictamen de `contador-guatemala` (2026-12-29). Hay que cotejar los arts. 18, 20 y 34 de la Ley del
IVA con el texto oficial antes de citarlos en pantalla (hoy la pantalla no los cita).

## Idea

El recibo **sigue siendo la compra**: de él cuelgan la deuda, el pago, la recepción y la siembra. La factura se anota
como su **respaldo fiscal** y va al libro de compras. No crea otra deuda ni otra entrada a bodega.

Si la factura da crédito, ese IVA deja de ser costo: se rebaja con fecha de hoy donde esté el producto. No se cambian
cantidades, pagos, salidas ni aplicaciones anteriores.

## Alcance de esta entrega

Una factura por uno o varios recibos del mismo proveedor, con su misma suma o hasta Q1.00 de diferencia, mes abierto o
cerrado. Lo demás se rechaza con un mensaje que dice cómo seguir (tabla «Lo que se impide»).

### Varios recibos, centavos y aviso del mes (2026-12-29)

- **Varios recibos.** Desde un recibo, «Agregar otros recibos de este proveedor», con la suma a la vista. Cada recibo
  entra completo en una sola factura; todos de la misma empresa, proveedor, moneda (GTQ) y vigentes. La factura entra una
  vez al libro con las líneas de todos (hasta 200), sin deuda ni entrada nueva. Todo o nada: el mensaje dice cuál recibo
  falla. Recibos de regímenes con y sin crédito no se juntan. La retención se revisa sobre el total de la factura y el
  aviso de factura atrasada sale del recibo más antiguo. Anularla libera todos.
- **Centavos.** Hasta Q1.00 de más o de menos (fijo). El libro lleva el total y el IVA exactos de la factura; la
  diferencia va a la línea mayor; lo que se debe no cambia y no hay partida de redondeo.
- **Aviso en la revisión del mes** (nunca impide declarar): recibos sin factura del mes revisado y los dos anteriores,
  con cuántos, de cuántos proveedores, cuánto y los días del más antiguo; aparte, los recibidos sin NIT del proveedor.
  La frase del crédito fiscal solo sale en régimen con crédito.
- **«Con factura»** se ve en la tarjeta y la ficha de Cuentas por pagar.
- Los enlaces viven en `libro_de_compras.recibos_de_factura` (migración `0050_fac_varios_recibos`, que copia los que ya
  había), en vez de la columna `respalda_documento_id`.

## Cómo se hace

1. Libro de compras, ficha del recibo (o la lista «Recibos sin factura»): botón **«Ya me dieron la factura»**.
2. Elegir la factura de la bandeja de la SAT (del mismo proveedor y total) o escribir serie, número, autorización y
   fechas. Las líneas salen solas del recibo.
3. **Revisar**: mes del crédito, IVA, cuánto baja la bodega y lo ya usado, y que la deuda no cambia. Es un ensayo: hace
   todo y lo deshace, así los problemas salen antes de confirmar.
4. **Confirmar.** El recibo queda «Con factura A-123».

Para deshacerlo: ficha de la factura, **«Anular»** (con motivo). Vuelve el costo, se anula la factura y el recibo queda
«sin factura».

## Reglas

| Tema | Regla |
|---|---|
| Libro | La factura va al libro con las líneas del recibo, sin marca de inventario ni de activo fijo y sin destino que reciba |
| Deuda y pago | No cambian |
| Costo por línea | Rebaja = IVA acreditable de la línea de la factura (IVA − IVA no acreditable) |
| Sin recibir | No hay rebaja: la línea queda con su costo neto y entra a bodega sin IVA |
| Recibida completa | Una `rebaja_de_costo` por línea; el kardex reparte entre la bodega y lo que ya salió |
| Gasto directo | La contabilidad abona el mismo gasto; si el ejercicio del recibo cerró, «recuperación de costos» |
| Sin Inventarios o sin Contabilidad | Igual, sin lo que no aplique |
| Sin crédito (pequeño contribuyente, régimen, plazo vencido) | Solo respaldo: el IVA se queda en el costo, sin partida |
| Recibo de un mes sin crédito y factura en un mes con crédito | Sin crédito (se anota como «otra causa») |
| Mes del crédito | El de recepción de la factura; el libro rechaza un mes declarado (elija el siguiente abierto del plazo) |
| Reportes de compras | Fuera del libro no se suman el recibo y su factura: cuenta la factura |
| Permiso | `libro-de-compras.documentos.respaldar` (quien registraba documentos lo recibe) |

Partidas. Factura: Debe IVA crédito fiscal / Haber puente de compras de inventario (o el gasto). Rebaja: la de
Inventarios (Debe puente / Haber inventario, cultivo en proceso, costo de ventas o el destino que tenga).

## Lo que se impide (salida manual: avisar al contador)

| Caso | Mensaje |
|---|---|
| Total que se aparta más de Q1.00 (o «IVA aparte») | Pida la factura por lo que suman los recibos, o no la enlace |
| Recibos de distinto proveedor o de regímenes con y sin crédito | Cada factura, sus recibos; avisar al contador |
| El recibo ya tiene factura | Anule primero la factura anterior |
| Recibo en otra moneda, con combustible, activo fijo o retenciones | No se enlaza todavía |
| La factura obliga a retener | No se enlaza todavía |
| Recibo recibido a medias, con resto descartado o línea apartada de «Por recibir» | Reciba lo que falta o devuelva la línea |
| Línea ya asignada a una siembra o ligada a una compra de ganado (con crédito) | Quite la asignación, enlace y vuelva a asignar |
| Nota de crédito o débito sobre una factura que respalda un recibo | No se anota todavía |
| Anular el recibo con factura, o eliminar la factura | Anule la factura |
| Quitar la factura cuando la mercadería se recibió después de enlazarla | Anule la recepción, anule la factura y reciba otra vez |
| Quitar la factura con el mes de la rebaja cerrado en Inventarios | Reabra el mes |
| Quitar la factura con una línea apartada de «Por recibir» después de enlazarla | Devuélvala a la bandeja y anule |

## Ejemplos

**1. Mes cerrado y mismo total.** Recibo de febrero: 10 sacos, Q1,120.00, pagado. Quedan 4 en bodega, 4 se aplicaron a
una siembra abierta y 2 se vendieron. La factura es de abril, Q1,120.00 (base Q1,000.00, IVA Q120.00): crédito en abril.
La bodega baja Q48.00, la siembra Q48.00 y el costo de ventas Q24.00. La deuda y el pago no cambian; febrero no se abre.

**2. Aún sin recibir.** Recibo de Q560.00, factura con IVA Q60.00: no hay rebaja; al recibir entra a Q500.00.

**3. Pequeño contribuyente.** Recibo de Q560.00, factura de Q560.00 sin crédito: no hay partida; la factura va al libro.

## Pasos

| Paso | Estado | Decisiones al programar |
|---|---|---|
| FAC-LLEGA | Hecho (2026-12-29) | Ver abajo |

- La rebaja de Inventarios es un documento por línea, con la fecha en que se recibió la factura (nunca antes de la
  entrada). El reparto «en existencia / ya usado» se mide por lo que baja el valor de las existencias.
- La partida de la factura es del Libro de compras (`recibo_respaldado`) y se anula como la de cualquier documento.
- Cultivos con la línea ya asignada y Ganadería con la compra ya ligada impiden enlazar.
- La factura de un recibo no se elimina: se anula. El recibo que ya tuvo factura tampoco se elimina.
- Toma el destino del recibo pero no se le manda: al anularla no se le avisa a Caja chica, Cuentas por pagar ni
  Cuentas por liquidar.
- A una fecha pasada (cuadratura, apertura, compras sin recibir y mercadería en tránsito) el IVA sale del costo solo
  desde la fecha de la factura; una anulada cuenta mientras su partida seguía en el mayor.
- En pantalla: se revisa (ensayo) antes de confirmar; cambiar cualquier dato obliga a revisar otra vez. La bandeja de la
  SAT ofrece solo las del mismo total y emisor. «Recibos sin factura» busca en todos los meses.
- Soporte no puede usar el permiso nuevo (es de la empresa). Entre los roles, lo recibe quien ya registraba documentos.

## Pendientes

- Un recibo con varias facturas; precio distinto, «me cobró el IVA aparte», descuentos y facturas parciales.
- Cambiar a «con crédito» (con motivo) un recibo de un régimen sin crédito; retenciones; notas sobre la factura enlazada.
- Lo que se le pregunta al contador de la finca: ¿acepta el crédito si la factura se emitió más de dos meses después de
  la entrega? Hoy se avisa y no se bloquea.

- Aviso de bancarización propio al enlazar (hoy vale la revisión que ya se hace).
