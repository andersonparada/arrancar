import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { autorizacionesDeEmbargos } from './autorizaciones-de-embargos.tablas.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { pagosDeRetenciones } from './pagos-de-retenciones.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'pagoId'
  | 'lineaDeReciboId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'descuentoId'
  | 'autorizacionId'
  | 'monto'
  | 'enDisputaAlPagar',
  AnyPgColumn
>;

export const llavesDeRenglonDeRetencion = (t: Columnas) => [
  foreignKey({
    name: 'renglones_de_retencion_pago_fk',
    columns: [t.pagoId, t.empresaId],
    foreignColumns: [pagosDeRetenciones.id, pagosDeRetenciones.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_retencion_linea_fk',
    columns: [t.lineaDeReciboId, t.localidadId, t.grupoDePagoId, t.empresaId],
    foreignColumns: [
      lineasDeRecibo.id,
      lineasDeRecibo.localidadId,
      lineasDeRecibo.grupoDePagoId,
      lineasDeRecibo.empresaId,
    ],
  }),
  ...llavesDeLoPagado(t),
];

const llavesDeLoPagado = (t: Columnas) => [
  foreignKey({
    name: 'renglones_de_retencion_descuento_fk',
    columns: [t.descuentoId, t.empresaId],
    foreignColumns: [descuentosProgramados.id, descuentosProgramados.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_retencion_autorizacion_fk',
    columns: [t.autorizacionId, t.empresaId],
    foreignColumns: [autorizacionesDeEmbargos.id, autorizacionesDeEmbargos.empresaId],
  }),
];

const indices = (t: Columnas) => [
  uniqueIndex('renglones_de_retencion_linea_unico')
    .on(t.pagoId, t.lineaDeReciboId)
    .where(sql`${t.autorizacionId} is null`),
  uniqueIndex('renglones_de_retencion_autorizacion_unico')
    .on(t.pagoId, t.autorizacionId)
    .where(sql`${t.autorizacionId} is not null`),
  index('renglones_de_retencion_linea_idx').on(t.lineaDeReciboId),
  index('renglones_de_retencion_descuento_idx').on(t.descuentoId),
  index('renglones_de_retencion_autorizacion_idx')
    .on(t.autorizacionId)
    .where(sql`${t.autorizacionId} is not null`),
];

export const reglasDeRenglonDeRetencion = (t: Columnas) => [
  ...indices(t),
  check('renglones_de_retencion_monto_positivo', sql`${t.monto} > 0`),
  check('renglones_de_retencion_disputa_no_negativa', sql`${t.enDisputaAlPagar} >= 0`),
];
