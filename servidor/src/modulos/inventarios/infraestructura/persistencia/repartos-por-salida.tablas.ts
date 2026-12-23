import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, primaryKey, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos } from './documentos.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { repartosDeCosto } from './repartos-de-costo.tablas.js';

type Columnas = Record<
  'empresaId' | 'documentoId' | 'movimientoDeEntradaId' | 'movimientoDeSalidaId' | 'monto',
  AnyPgColumn
>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'repartos_por_salida_reparto_fk',
    columns: [t.documentoId, t.movimientoDeEntradaId],
    foreignColumns: [repartosDeCosto.documentoId, repartosDeCosto.movimientoDeEntradaId],
  }),
  foreignKey({
    name: 'repartos_por_salida_documento_fk',
    columns: [t.documentoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'repartos_por_salida_entrada_fk',
    columns: [t.movimientoDeEntradaId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'repartos_por_salida_salida_fk',
    columns: [t.movimientoDeSalidaId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
];

/**
 * Qué parte del «a resultados» de un costo adicional o rebaja corresponde a cada salida (CT-INV-b). Es derivada: el
 * recálculo la regenera. Sin alcance por bodega, como `movimientos`: un alcance recortaría la suma.
 */
export const repartosPorSalida = esquemaInventarios.table(
  'repartos_por_salida',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoId: uuid().notNull(),
    movimientoDeEntradaId: uuid().notNull(),
    movimientoDeSalidaId: uuid().notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    primaryKey({
      name: 'repartos_por_salida_pk',
      columns: [t.documentoId, t.movimientoDeEntradaId, t.movimientoDeSalidaId],
    }),
    ...llaves(t),
    index('repartos_por_salida_entrada_idx').on(t.movimientoDeEntradaId),
    index('repartos_por_salida_salida_idx').on(t.movimientoDeSalidaId),
    check('repartos_por_salida_monto', sql`${t.monto} <> 0`),
    check('repartos_por_salida_distintos', sql`${t.movimientoDeEntradaId} <> ${t.movimientoDeSalidaId}`),
    politicaPorEmpresa(),
  ],
);
