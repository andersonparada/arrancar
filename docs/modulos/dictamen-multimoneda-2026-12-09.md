# Dictamen del contador sobre lo programado de Multimoneda, Tarjeta e Inventarios con Activos fijos (2026-12-09)

Revisión de las dudas que los pasos MM-B2 a MM-C6, TC-5/TC-8 e INV-AF+AFI-9 resolvieron por lo conservador. Veredicto
global: **correcto con ajustes**. V-5, V-7, V-9, V-11, V-12 y el flujo de efectivo siguen la NIIF para las Pymes
(secciones 7 y 30) y la ley. Las respuestas del usuario (U-1 a U-9, todas con la recomendación del contador) están al
final y mandan.

## Lo que queda como está

- **V-5 conversión de divisas:** la pata extranjera al tipo de referencia del día; el diferencial es contra los quetzales
  que de verdad salieron o entraron (NIIF 30.7, 30.10; LAT art. 21 num. 28 permite deducir la pérdida en compraventa de
  divisas con entidades supervisadas). Dato informativo, sin cambiar saldos: en la línea de la conversión del reporte del
  diferencial, mostrar aparte la «diferencia entre libros y referencia de lo vendido».
- **V-7 saldos iniciales al tipo del corte:** correcto (NIIF 30.9).
- **V-9 inverso al tipo del original:** correcto; la diferencia contra la base del mes cae en el no realizado del mes.
- **V-10 monto en letras en dólares:** correcto con redacción: «UN DÓLAR CON 00/100»; «DE» tras millón/millones cuando no
  sigue otra cifra («UN MILLÓN DE DÓLARES», también en quetzales); centavos «CON 25/100»; el catálogo admite el plural
  largo «DÓLARES DE LOS ESTADOS UNIDOS DE AMÉRICA» (por omisión «DÓLARES»). Vale el importe en letras (Código de Comercio
  art. 386).
- **V-11 ISR de intereses en dólares:** al tipo de la nota, bruto en quetzales = neto + ISR.
- **V-12 bancarización de pagos en dólares:** correcto (Decreto 20-2006 art. 20, reformado por el Decreto 4-2012 art. 27;
  conversión con el tipo de referencia, Decreto 94-2000 art. 4). Probar que los pagos en dólares suman al mes del
  proveedor. R9 sigue en quetzales con columnas informativas «Moneda» y «Monto en moneda».
- **Flujo de efectivo:** el efecto del tipo de cambio con la referencia (NIIF 7.11 y 7.13), con ajustes: la regla de
  vigencia del núcleo (último tipo hasta 7 días) y fallar solo sin tipo en esos 7 días, como error esperado 422
  (`TipoDeCambioNoDisponible`), nunca 500; un rango que termina en el futuro termina hoy; el pie dice los tipos usados y
  «Fuente: Banco de Guatemala»; las tarjetas de crédito en dólares no son efectivo; nota en el pie si el rango empieza a
  media mes.
- **Contraseñas y aplicaciones automáticas de notas** con el tipo anterior: sin confirmación, pero en la lista
  «Operaciones con tipo por revisar» (§8.6) y con aviso en la respuesta. Fin de semana y asueto no son «tipo anterior».
- **Cheque de apertura** no cruza monedas; el mensaje dice qué hacer («Registre el cheque en la moneda del documento» o
  «use un pago normal»).
- **El costo que llega de Inventarios no se anula a mano en Activos fijos**: correcto (un hecho, una fuente).

## Respuestas del usuario (2026-12-09) y lo que hay que programar

| # | Decisión | Qué cambia |
|---|---|---|
| U-1 | El tope de «diferencia menor» se compara con el **equivalente en quetzales** del ajuste (al tipo del ajuste). | Cuentas por pagar: `aQuetzales(monto, tipo) ≤ tope`; el mensaje muestra las dos cifras («US$3.30 = Q25.23 al tipo 7.64489; el máximo es Q25.00»). |
| U-2 | El **ajuste de saldo** y la **aplicación manual** de una nota piden confirmar el tipo anterior (`confirmarTipoAnterior`), como el saldo inicial (PU-10). Las aplicaciones automáticas y las contraseñas no, pero salen en «por revisar». | Cuentas por pagar y su cliente. |
| U-3 | Un documento en moneda extranjera **anulado con saldo después de un cierre**: la anulación es una liquidación de clase `anulacion` del saldo pendiente al **valor original** proporcional, en el mes de la anulación, con naturaleza propia «reversión por anulación» (sin sugerencia de deducible o gravable). Los meses anteriores no cambian. | Contrato §9.2: sumar `'anulacion'` a `liquidaciones[].clase` y la naturaleza nueva al reporte (`arquitecto-de-datos` revisa el contrato). |
| U-4 | Se permite pagar una **deuda en USD con la tarjeta en GTQ** (POS local), con el **tipo acordado del comprobante**, como el cheque cruzado. Deuda en GTQ a la parte en USD de la tarjeta sigue rechazada. | Cuentas por pagar (regla `pagos_monedas_cruzadas_solo_con_movimiento` y forma tarjeta) y su cliente. |
| U-5 | Textos del aviso al pagar con tarjeta (abajo). Para la retención del 5 % al pequeño contribuyente, texto neutral hasta cotejar el reglamento. | Cuentas por pagar (TC-5) y cliente (TC-8): se quita `pendienteDeCotejo` de los dos textos nuevos. |
| U-6 | La salida `obra_de_activo_fijo` dice si es **material de obra** (clase «construcción») o **mercadería para uso propio** (clase «adquisición»); la clase sigue a ese campo. Ayuda fija: «Si el bien es para uso personal del dueño, socios o empleados, no use esta salida: es un retiro y genera IVA (Ley del IVA art. 3 num. 6)». Aviso, sin bloquear, si el artículo tiene entradas sin documento en el período de costeo. | Inventarios (salida y orden a Activos fijos) y su cliente. Sin débito de IVA si el bien se usa en la actividad gravada. |
| U-7 | **Devolución de obra** en Inventarios (entrada referida a la salida, que manda a Activos fijos un costo negativo con `origen = 'inventario'`) y **Reclasificar costo** entre activos en construcción en Activos fijos (auditado, sin tocar Inventarios). Activo ya en uso con mes cerrado: la corrección va por un costo posterior en un tramo nuevo (§7.4). | Inventarios y Activos fijos; amplía el check de `monto < 0` (`arquitecto-de-datos`). |
| U-8 | Intereses en dólares: se puede escribir el **ISR en quetzales de la constancia del banco**; el bruto en quetzales es el neto convertido más ese ISR, y el reporte de intereses muestra la diferencia con el cálculo. | Bancos y su cliente. |
| U-9 | Saldos iniciales en dólares con un **corte que no es fin de mes**: aviso (sin bloqueo) «El corte no es fin de mes: los libros anteriores probablemente están a otro tipo; la diferencia es diferencial cambiario del sistema anterior y la registra su contador en la apertura». También en saldos iniciales de Cuentas por pagar. | Bancos y Cuentas por pagar. |

### Textos del aviso al pagar con tarjeta (U-5)

- **IVA** (el libro fijó retención de IVA al cargo, salvo factura especial): «Pago con tarjeta: la retención del IVA de esta
  factura la practica la operadora de la tarjeta al proveedor, no su empresa. No le retenga IVA ni emita constancia por
  esta factura. Si ya registró la retención en Libro de compras, quítela antes de pagar; si ya emitió la constancia en
  Retenciones Web, anúlela allí. Consulte a su contador.»
- **ISR** (proveedor del Régimen Opcional Simplificado; LAT art. 48): «La tarjeta no descuenta retenciones: el proveedor
  recibirá el total. La retención del ISR sigue siendo obligación de su empresa (la operadora de la tarjeta no la hace).
  Antes de pagar con tarjeta, acuerde con el proveedor cómo se le descontará o consulte a su contador.»
- **Pequeño contribuyente (retención del 5 %):** «Pago con tarjeta: revise con su contador si debe retener el IVA de esta
  factura.»
- Una vez por pago; la factura especial no lleva el aviso de IVA.

## Por cotejar (no cambian los veredictos)

El artículo del AG 425-2006 que releva al agente que paga con tarjeta; el número de artículo de la retención de las
operadoras (3 o 4 del Decreto 20-2006); si la operadora también sustituye la retención del 5 % al pequeño contribuyente;
el art. 21 num. 28 y el art. 23 lit. o) de la LAT tras el expediente 293-2013 de la Corte de Constitucionalidad (V-1).
