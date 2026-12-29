import { sql } from 'drizzle-orm';
import { check, foreignKey, index, text, uniqueIndex, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { cuentas } from '../../../contabilidad/infraestructura/persistencia/cuentas.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import type { MedidaDeRubro } from '../../dominio/rubro.js';
import { esquemaPresupuestos } from './esquema.tablas.js';
import { rubros } from './rubros.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  rubroId: uuid().notNull(),
  /** Lo que mide el rubro, copiado y atado a él por la llave compuesta. */
  mide: text().$type<MedidaDeRubro>().notNull(),
  cuentaId: uuid(),
  conceptoId: uuid(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'origenes_rubro_fk',
    columns: [t.rubroId, t.mide, t.empresaId],
    foreignColumns: [rubros.id, rubros.mide, rubros.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'origenes_cuenta_fk',
    columns: [t.cuentaId, t.empresaId],
    foreignColumns: [cuentas.id, cuentas.empresaId],
  }),
  foreignKey({
    name: 'origenes_concepto_fk',
    columns: [t.conceptoId, t.empresaId],
    foreignColumns: [conceptosDeGasto.id, conceptosDeGasto.empresaId],
  }),
];

/** Nada cae en dos rubros: una cuenta está en uno solo, y un concepto en uno por cada cosa que se mide. */
const unicosEIndices = (t: Columnas) => [
  uniqueIndex('origenes_cuenta_unica')
    .on(t.empresaId, t.cuentaId)
    .where(sql`${t.cuentaId} is not null`),
  uniqueIndex('origenes_concepto_unico')
    .on(t.empresaId, t.conceptoId, t.mide)
    .where(sql`${t.conceptoId} is not null`),
  index('origenes_empresa_idx').on(t.empresaId),
  index('origenes_rubro_idx').on(t.rubroId),
  index('origenes_cuenta_idx').on(t.cuentaId),
  index('origenes_concepto_idx').on(t.conceptoId),
];

const reglas = (t: Columnas) => [
  check('origenes_uno_solo', sql`num_nonnulls(${t.cuentaId}, ${t.conceptoId}) = 1`),
  check('origenes_medida_de_cuenta', sql`${t.cuentaId} is null or ${t.mide} in ('ingreso', 'gasto')`),
  check('origenes_medida_de_concepto', sql`${t.conceptoId} is null or ${t.mide} in ('gasto', 'compra', 'inversion')`),
];

/** De dónde sale el real de cada rubro: cuentas de Contabilidad y conceptos del Libro de compras. */
export const origenesDeRubros = esquemaPresupuestos.table('origenes_de_rubros', columnas, (t) => [
  ...llaves(t),
  ...unicosEIndices(t),
  ...reglas(t),
  politicaPorEmpresa(),
]);
