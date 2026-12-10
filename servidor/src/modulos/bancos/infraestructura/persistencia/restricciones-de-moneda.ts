import { sql } from 'drizzle-orm';
import { check, foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';

type ColumnasDeMovimiento = {
  cuentaBancariaId: AnyPgColumn;
  moneda: AnyPgColumn;
  monto: AnyPgColumn;
  tipoDeCambio: AnyPgColumn;
  montoEnQuetzales: AnyPgColumn;
  fechaDelTipoDeCambio: AnyPgColumn;
};

/**
 * La moneda del movimiento es la de su cuenta (la llave compuesta no deja cambiar la moneda de una cuenta con
 * movimientos) y, en quetzales, el tipo es 1 y el equivalente es el monto.
 */
export const restriccionesDeMoneda = (t: ColumnasDeMovimiento) => [
  foreignKey({
    name: 'movimientos_cuenta_y_moneda_fk',
    columns: [t.cuentaBancariaId, t.moneda],
    foreignColumns: [cuentasBancarias.id, cuentasBancarias.moneda],
  }),
  check(
    'movimientos_quetzales_sin_cambio',
    sql`${t.moneda} <> 'GTQ' or (${t.tipoDeCambio} = 1 and ${t.montoEnQuetzales} = ${t.monto} and ${t.fechaDelTipoDeCambio} is null)`,
  ),
  check('movimientos_tipo_y_equivalente_positivos', sql`${t.tipoDeCambio} > 0 and ${t.montoEnQuetzales} > 0`),
];

type ColumnasDeTransferencia = {
  cuentaOrigenId: AnyPgColumn;
  cuentaDestinoId: AnyPgColumn;
  monedaOrigen: AnyPgColumn;
  monedaDestino: AnyPgColumn;
  monto: AnyPgColumn;
  montoDestino: AnyPgColumn;
  diferencialEnQuetzales: AnyPgColumn;
};

/** Cada pata de la transferencia lleva la moneda de su cuenta; entre cuentas de la misma moneda no hay diferencial. */
export const restriccionesDeMonedaDeTransferencia = (t: ColumnasDeTransferencia) => [
  foreignKey({
    name: 'transferencias_origen_y_moneda_fk',
    columns: [t.cuentaOrigenId, t.monedaOrigen],
    foreignColumns: [cuentasBancarias.id, cuentasBancarias.moneda],
  }),
  foreignKey({
    name: 'transferencias_destino_y_moneda_fk',
    columns: [t.cuentaDestinoId, t.monedaDestino],
    foreignColumns: [cuentasBancarias.id, cuentasBancarias.moneda],
  }),
  check(
    'transferencias_misma_moneda',
    sql`${t.monedaOrigen} <> ${t.monedaDestino} or (${t.montoDestino} = ${t.monto} and ${t.diferencialEnQuetzales} = 0)`,
  ),
  check('transferencias_monto_destino_positivo', sql`${t.montoDestino} > 0`),
];
