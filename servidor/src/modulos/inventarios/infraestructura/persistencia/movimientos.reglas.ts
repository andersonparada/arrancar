import { TIPOS_DE_INVENTARIO } from '../../dominio/tipos-de-inventario.js';
import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'tipo'
  | 'tipoDeInventario'
  | 'ordenDelDia'
  | 'cantidad'
  | 'cantidadEscrita'
  | 'unidadEscritaId'
  | 'costoUnitario'
  | 'costoTotal'
  | 'saldoCantidad'
  | 'saldoValor'
  | 'bodegaId'
  | 'lineaDeDocumentoDeCompraId'
  | 'documentoDeCompraId'
  | 'fecha'
  | 'fechaDeCapa'
  | 'montoDeNota'
  | 'movimientoDeOrigenId',
  AnyPgColumn
>;

const tiposDeInventario = sql.raw(TIPOS_DE_INVENTARIO.map((tipo) => `'${tipo}'`).join(', '));

const reglaDelTipo = (t: Columnas) =>
  check('movimientos_tipo_de_inventario', sql`${t.tipoDeInventario} in (${tiposDeInventario})`);

/**
 * Solo una devolución al proveedor aplica un monto distinto de su costo: de la nota (INV-5e) o, sin factura, de la
 * deuda por facturar de su entrada.
 */
const reglaDelMontoDeNota = (t: Columnas) =>
  check(
    'movimientos_monto_de_nota',
    sql`${t.montoDeNota} is null or (${t.montoDeNota} >= 0 and ${t.tipo} = 'salida' and (${t.lineaDeDocumentoDeCompraId} is not null or ${t.movimientoDeOrigenId} is not null))`,
  );

const reglasDeLoQueLlevaElRenglon = (t: Columnas) => [
  check('movimientos_bodega_salvo_valor', sql`${t.tipo} = 'valor' or ${t.bodegaId} is not null`),
  check('movimientos_unidad_escrita_completa', sql`(${t.cantidadEscrita} is null) = (${t.unidadEscritaId} is null)`),
  check(
    'movimientos_linea_de_compra_completa',
    sql`(${t.lineaDeDocumentoDeCompraId} is null) = (${t.documentoDeCompraId} is null)`,
  ),
];

/** Los checks de §5.10: el signo de la cantidad y del costo según el tipo, y los saldos que nunca son negativos. */
export function reglasDeMovimiento(t: Columnas) {
  return [
    check('movimientos_tipo', sql`${t.tipo} in ('entrada', 'salida', 'valor', 'traslado')`),
    reglaDelTipo(t),
    check('movimientos_orden_del_dia', sql`${t.ordenDelDia} in (0, 1, 2)`),
    check(
      'movimientos_cantidad_por_tipo',
      sql`(${t.tipo} = 'entrada' and ${t.cantidad} > 0) or (${t.tipo} = 'salida' and ${t.cantidad} < 0) or (${t.tipo} = 'valor' and ${t.cantidad} = 0) or (${t.tipo} = 'traslado' and ${t.cantidad} <> 0)`,
    ),
    check('movimientos_costo_unitario', sql`${t.costoUnitario} >= 0`),
    check(
      'movimientos_costo_por_tipo',
      sql`(${t.tipo} = 'entrada' and ${t.costoTotal} >= 0) or (${t.tipo} = 'salida' and ${t.costoTotal} <= 0) or ${t.tipo} in ('valor', 'traslado')`,
    ),
    check('movimientos_saldos_no_negativos', sql`${t.saldoCantidad} >= 0 and ${t.saldoValor} >= 0`),
    check('movimientos_saldo_sin_cantidad', sql`${t.saldoCantidad} > 0 or ${t.saldoValor} = 0`),
    ...reglasDeLoQueLlevaElRenglon(t),
    reglaDelMontoDeNota(t),
    check('movimientos_fecha_de_capa', sql`${t.fechaDeCapa} is null or ${t.fechaDeCapa} <= ${t.fecha}`),
  ];
}
