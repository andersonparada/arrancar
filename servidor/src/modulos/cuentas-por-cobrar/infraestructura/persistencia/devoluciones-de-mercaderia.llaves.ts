import { sql } from 'drizzle-orm';
import { foreignKey, index } from 'drizzle-orm/pg-core';
import type { Cols } from './compartido.js';
import { devolucionesDeVenta } from './devoluciones-de-venta.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';

type T = Cols<'empresaId' | 'devolucionDeVentaId' | 'movimientoDeCajaId'>;

/** Lo de `devoluciones` (de saldos a favor) que nace de devolver mercadería de una venta (VCJ-14). */
export const llavesDeLaMercaderiaDevuelta = (t: T) => [
  foreignKey({
    name: 'devoluciones_devolucion_de_venta_fk',
    columns: [t.devolucionDeVentaId, t.empresaId],
    foreignColumns: [devolucionesDeVenta.id, devolucionesDeVenta.empresaId],
  }),
  foreignKey({
    name: 'devoluciones_movimiento_de_caja_fk',
    columns: [t.movimientoDeCajaId, t.empresaId],
    foreignColumns: [movimientosDeCaja.id, movimientosDeCaja.empresaId],
  }),
];

export const indicesDeLaMercaderiaDevuelta = (t: T) => [
  index('devoluciones_devolucion_de_venta_idx')
    .on(t.devolucionDeVentaId)
    .where(sql`${t.devolucionDeVentaId} is not null`),
  index('devoluciones_movimiento_de_caja_idx')
    .on(t.movimientoDeCajaId)
    .where(sql`${t.movimientoDeCajaId} is not null`),
];
