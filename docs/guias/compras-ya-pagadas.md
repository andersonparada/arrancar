# Compras ya pagadas: lo que el contador debe saber

## El efectivo baja solo del dinero guardado

Al anotar una factura pagada con «Efectivo de la empresa», Arrancar saca solo del dinero guardado lo que se le entregó al
proveedor. No anote además una salida: se contaría dos veces. Si el proveedor devuelve efectivo, entra solo.

- Si el día del pago ya se contó, o su mes ya cerró, la factura queda pagada ese día y la salida va con fecha de hoy.
- Lo pagado **antes de contar el dinero por primera vez** no baja del dinero guardado: ese conteo ya lo tomó en cuenta. La
  pantalla lo avisa antes de guardar y en la ficha de la factura. La partida contable sí abona Caja o la puente: la
  revisa el contador.
- Si no alcanza el efectivo guardado, no se guarda nada.
- Si la salida de un pago se anotó a mano (antes de este cambio), anúlela y use «Corregir el pago». El reporte «Compras ya
  pagadas» los marca como «Efectivo sin salida ligada».
- Si pagó con la caja de un turno, anótelo también en ese turno.

Al cerrar, la cuenta puente de salidas por clasificar debe quedar en cero. Saldo deudor: salió dinero como «Otra cosa» y
falta clasificarlo. Saldo acreedor: hay un pago sin su salida, o con la salida anotada otro día.

## «Pago a proveedores»: enlácelo a Anticipos a proveedores y pagos por aplicar

Con la opción encendida, la nota de débito y el cheque admiten el concepto «Pago a proveedores». Enlácelo a Anticipos a
proveedores y pagos por aplicar (1.1.19), la misma cuenta de «Pagos por aplicar»; las plantillas ya lo traen. La partida
del banco carga esa cuenta y el pago de la factura la descarga contra Proveedores. Si ya lo enlazó a Proveedores, lo
ligado está bien; antes de cambiarlo, pase a 1.1.19 el saldo de las notas sin ligar: partida Debe 1.1.19 / Haber la
cuenta anterior por lo disponible de las notas y cheques «Pago a proveedores» sin ligar, y después cambie el enlace.

Antes de apagar la opción, cada nota de débito «Pago a proveedores» debe quedar ligada a su compra o pasar al concepto
«Anticipo a proveedores». Si pasa a Cuentas por pagar, márquela entonces allí y aplíquela a su factura. Si ya se aplicó
dos veces con el concepto enlazado a Proveedores, el contador asienta Debe 1.1.19 / Haber 2.1.01 por el monto aplicado.

## Caso 1: el cheque es de septiembre y el pago se anotó en octubre

Factura con cheque de septiembre anotada en octubre como «No sé todavía» y aclarada después.

| Partida                             | Debe                                  | Haber                                 |
| ----------------------------------- | ------------------------------------- | ------------------------------------- |
| Octubre, el pago                    | Proveedores Q1,120.00                 | Compras pagadas por aclarar Q1,120.00 |
| Aclaración, con la fecha del cheque | Compras pagadas por aclarar Q1,120.00 | El concepto del cheque Q1,120.00      |

Al 30 de septiembre la cuenta por aclarar queda deudora por Q1,120.00 y en octubre llega a cero: es un anticipo, porque el
dinero ya había salido. Si el corte es el 31 de diciembre, preséntelo como anticipo a proveedores y no como pasivo
negativo.

## Caso 2: un cheque anterior al inicio anotado en Bancos después de armar la apertura

| Partida                         | Debe                          | Haber                              |
| ------------------------------- | ----------------------------- | ---------------------------------- |
| Bancos, con la fecha del inicio | Reparaciones Q1,120.00        | Banco Q1,120.00                    |
| La factura                      | Gasto Q1,000.00 e IVA Q120.00 | Proveedores Q1,120.00              |
| El pago o la aclaración         | Proveedores Q1,120.00         | Apertura por regularizar Q1,120.00 |

Proveedores cuadra, pero el gasto queda en Q2,120.00 y Apertura por regularizar, acreedora por Q1,120.00 (al cerrar pide
motivo). Ajuste del contador:

| Debe                               | Haber                  |
| ---------------------------------- | ---------------------- |
| Apertura por regularizar Q1,120.00 | Reparaciones Q1,120.00 |
