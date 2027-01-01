# Registrar compras ya pagadas

Para las empresas que anotan en la factura con qué se pagó. Lo contable está en
[Compras ya pagadas: lo que el contador debe saber](compras-ya-pagadas.md).

## Una factura

En **Libro de compras > Ingreso de facturas > Registrar factura** escriba lo que dice el documento y conteste
**«¿Ya se pagó?»**:

- **Todavía no**: después, desde la factura, pulse **«Ya se pagó»**.
- **Sí, ya se pagó**: elija con qué.

| Con qué | Qué debe saber |
|---|---|
| Efectivo de la empresa | Si salió del dinero guardado, baja solo: no anote otra salida. Si salió de la caja de un turno, anótelo también en ese turno. Si se pagó **antes de contar el dinero por primera vez**, no baja: ese conteo ya lo tomó en cuenta. La pantalla lo avisa antes de guardar y en la factura; si en realidad se pagó después, corrija la fecha. |
| Banco de la empresa | Elija el cheque o la transferencia. Puede buscarlo por número, beneficiario o monto. Si no está anotado, use el enlace que está debajo: se abre en otra pestaña y la factura no se pierde. |
| El dueño o un socio | Queda como deuda de la empresa con esa persona. |
| No sé todavía | Queda «Falta aclarar». Cuando lo sepa, en la factura pulse **«Aclarar con qué se pagó»**. Pide el permiso de aclarar, que puede tener Oficina. |

Si a la factura le tocaba retención y pagó todo, dígalo: Arrancar pregunta quién pone lo que no se retuvo.

### Pagar a un proveedor desde el banco

El cheque o la transferencia a un proveedor se anota en Bancos con el concepto **«Pago a proveedores»** (la
transferencia, como nota de débito) y después se elige en la factura con «Banco de la empresa». Proveedores baja una sola
vez.

## Varias a la vez

En **DTE de la SAT** marque las filas, pulse **Completar**, conteste **«¿Ya se pagó?»** una sola vez y luego
**Confirmar**. El cheque o la transferencia se elige en cada fila, no para varias a la vez.

## Nota de crédito sobre una factura pagada

Al registrarla se pregunta qué pasó con el dinero. Si todavía no lo devuelven, la factura queda «El proveedor le debe»;
cuando lo devuelvan, en la factura pulse **«Ya me lo devolvió»**.

## Quién puede hacer qué

| Quién | Permisos |
|---|---|
| Oficina | Registra y paga, ve la lista de compras ya pagadas y **aclara** un «No sé todavía»: `libro-de-compras.compras-pagadas.ver` y `libro-de-compras.pagos.aclarar`. |
| Dueña | Además, **corrige** y **quita** un pago: `libro-de-compras.pagos.corregir`. |

## Si se equivocó

Una factura que alguna vez tuvo un pago no se elimina, ni después de quitarlo: se anula y queda en el historial. Después
puede registrarla otra vez con el mismo número.

En la factura use **«Corregir el pago»** o **«Quitar el pago»** (en una devolución dicen **«Corregir la devolución»** y
**«Quitar la devolución»**) y escriba el motivo. Lo que había bajado del dinero guardado vuelve solo. No anule a mano una
salida que hizo el sistema.

## Revisar

En la lista de facturas, el filtro **Pago** muestra las que están sin pagar, por aclarar o con dinero que el proveedor le
debe.

**El filtro no deja ver las facturas anuladas.** Si anuló una factura pagada y el proveedor todavía no le devuelve el
dinero, **no sale** en «El proveedor le debe», ni en el filtro de la lista ni en el reporte. En la lista de facturas, que
abre sin las anuladas, escoja en los filtros el estado «Anulados» y el mes de la factura: en su ficha siguen la deuda del proveedor y el botón **«Ya me lo devolvió»**.
