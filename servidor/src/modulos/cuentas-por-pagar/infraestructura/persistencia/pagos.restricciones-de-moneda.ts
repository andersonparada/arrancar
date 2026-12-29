import { sql } from 'drizzle-orm';
import { check, unique, type AnyPgColumn } from 'drizzle-orm/pg-core';

/** Las columnas de `pagos` que usan las restricciones de moneda. */
type T = Record<
  | 'id'
  | 'empresaId'
  | 'proveedorId'
  | 'forma'
  | 'monto'
  | 'moneda'
  | 'monedaDeLosCargos'
  | 'tipoDeCambio'
  | 'tipoDeReferencia'
  | 'montoEnQuetzales',
  AnyPgColumn
>;

/**
 * La moneda de un pago: `monto` está en la de los cargos; `moneda` es la de la cuenta de la que sale. Solo los pagos con
 * movimiento propio (cheque, nota de débito y tarjeta; el cheque de apertura no tiene movimiento y queda en la moneda de los cargos) cruzan monedas; el efectivo es siempre en quetzales. La llave
 * `(id, empresa, proveedor, moneda de los cargos)` la usan las líneas para que todas sean de la misma moneda.
 */
export const restriccionesDeMonedaDelPago = (t: T) => [
  check('pagos_tipo_de_cambio_positivo', sql`${t.tipoDeCambio} > 0`),
  check('pagos_tipo_de_referencia_positivo', sql`${t.tipoDeReferencia} is null or ${t.tipoDeReferencia} > 0`),
  check(
    'pagos_monedas_cruzadas_solo_con_movimiento',
    sql`${t.moneda} = ${t.monedaDeLosCargos} or ${t.forma} in ('cheque', 'nota_de_debito', 'tarjeta')`,
  ),
  check(
    'pagos_quetzales_sin_cambio',
    sql`${t.moneda} <> 'GTQ' or ${t.monedaDeLosCargos} <> 'GTQ' or (${t.tipoDeCambio} = 1 and ${t.montoEnQuetzales} = ${t.monto})`,
  ),
  check(
    'pagos_efectivo_en_quetzales',
    sql`${t.forma} <> 'efectivo' or (${t.moneda} = 'GTQ' and ${t.monedaDeLosCargos} = 'GTQ')`,
  ),
  check(
    'pagos_compensacion_en_quetzales',
    sql`${t.forma} <> 'compensacion' or (${t.moneda} = 'GTQ' and ${t.monedaDeLosCargos} = 'GTQ')`,
  ),
  unique('pagos_id_moneda_de_cargos_unico').on(t.id, t.empresaId, t.proveedorId, t.monedaDeLosCargos),
];
