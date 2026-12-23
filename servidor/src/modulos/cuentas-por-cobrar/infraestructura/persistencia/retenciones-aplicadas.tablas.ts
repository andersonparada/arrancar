import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { retencionesRecibidas } from '../../../libro-de-ventas/infraestructura/persistencia/retenciones-recibidas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cobros } from './cobros.tablas.js';
import { columnasDeMoneda, soloQuetzales } from './compartido.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

type Columnas = Record<
  'id' | 'empresaId' | 'clienteId' | 'cobroId' | 'cargoId' | 'retencionRecibidaId' | 'vigente' | 'monto',
  AnyPgColumn
>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'retenciones_aplicadas_cobro_fk',
    columns: [t.cobroId, t.empresaId, t.clienteId],
    foreignColumns: [cobros.id, cobros.empresaId, cobros.clienteId],
  }),
  foreignKey({
    name: 'retenciones_aplicadas_cargo_fk',
    columns: [t.cargoId, t.empresaId, t.clienteId],
    foreignColumns: [documentosDeCartera.id, documentosDeCartera.empresaId, documentosDeCartera.clienteId],
  }),
  foreignKey({
    name: 'retenciones_aplicadas_retencion_fk',
    columns: [t.retencionRecibidaId, t.empresaId],
    foreignColumns: [retencionesRecibidas.id, retencionesRecibidas.empresaId],
  }),
];

/**
 * Una retención recibida que un cobro descuenta de un cargo (§6.6 de cartera): el cliente retuvo y entregó su
 * constancia, así que el saldo baja sin dinero. El monto se copia de la retención. Una retención baja el saldo una
 * sola vez. `retencion_recibida_id` apunta a `libro_de_ventas.retenciones_recibidas` con su empresa.
 */
export const retencionesAplicadas = esquemaCuentasPorCobrar.table(
  'retenciones_aplicadas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    cobroId: uuid().notNull(),
    cargoId: uuid().notNull(),
    clienteId: uuid().notNull(),
    retencionRecibidaId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    vigente: boolean().notNull().default(true),
    ...columnasDeMoneda(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    index('retenciones_aplicadas_retencion_idx').on(t.retencionRecibidaId, t.empresaId),
    unique('retenciones_aplicadas_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('retenciones_aplicadas_retencion_unica')
      .on(t.retencionRecibidaId)
      .where(sql`${t.vigente}`),
    // Completo: un reporte a una fecha también lee lo que ya no está vigente.
    index('retenciones_aplicadas_cargo_idx').on(t.cargoId),
    index('retenciones_aplicadas_cobro_idx').on(t.cobroId),
    check('retenciones_aplicadas_monto_positivo', sql`${t.monto} > 0`),
    soloQuetzales('retenciones_aplicadas_solo_quetzales', t),
    politicaPorEmpresa(),
  ],
);
