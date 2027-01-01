import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  numeric,
  primaryKey,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { SIN_MERMA_POR, type SinMermaPor } from '../../dominio/merma.js';
import { enSql } from './ajustes.reglas.js';
import { ajustes } from './ajustes.tablas.js';
import { articulos } from './articulos.tablas.js';
import { conteos } from './conteos.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';
import { articulosDelMargen } from './margenes-de-merma.tablas.js';

const columnas = {
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  ajusteId: uuid().notNull(),
  articuloId: uuid().notNull(),
  articuloDelMargenId: uuid().notNull(),
  porcentaje: numeric({ precision: 6, scale: 3 }).notNull(),
  conteoAnteriorId: uuid(),
  desde: timestamp({ withTimezone: true }),
  hasta: timestamp({ withTimezone: true }).notNull(),
  vendido: numeric({ precision: 16, scale: 4 }).notNull(),
  falto: numeric({ precision: 16, scale: 4 }).notNull(),
  tope: numeric({ precision: 16, scale: 4 }).notNull(),
  sinMermaPor: text().$type<SinMermaPor>(),
  ...marcasDeTiempo,
  ...autoria,
};

type Llaves = Record<'empresaId' | 'ajusteId' | 'articuloId' | 'articuloDelMargenId' | 'conteoAnteriorId', AnyPgColumn>;

const llaves = (t: Llaves) => [
  foreignKey({
    name: 'calculos_de_merma_ajuste_fk',
    columns: [t.ajusteId, t.empresaId],
    foreignColumns: [ajustes.id, ajustes.empresaId],
  }),
  foreignKey({
    name: 'calculos_de_merma_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'calculos_de_merma_margen_fk',
    columns: [t.articuloDelMargenId, t.empresaId],
    foreignColumns: [articulosDelMargen.id, articulosDelMargen.empresaId],
  }),
  foreignKey({
    name: 'calculos_de_merma_conteo_anterior_fk',
    columns: [t.conteoAnteriorId, t.empresaId],
    foreignColumns: [conteos.id, conteos.empresaId],
  }),
];

/**
 * Con qué se separó la merma de cada artículo de un ajuste de conteo (INV-MERMA): el porcentaje, las ventas y el tope,
 * como constancia. Se lee junto a su ajuste, que lleva la seguridad por bodega.
 */
export const calculosDeMerma = esquemaInventarios.table('calculos_de_merma', columnas, (t) => [
  primaryKey({ name: 'calculos_de_merma_pk', columns: [t.empresaId, t.ajusteId, t.articuloId] }),
  ...llaves(t),
  index('calculos_de_merma_ajuste_idx').on(t.ajusteId),
  index('calculos_de_merma_margen_idx').on(t.articuloDelMargenId),
  check('calculos_de_merma_cantidades', sql`${t.vendido} >= 0 and ${t.falto} >= 0 and ${t.tope} >= 0`),
  check('calculos_de_merma_sin_merma_por', sql`${t.sinMermaPor} in (${enSql(SIN_MERMA_POR)})`),
  politicaPorEmpresa(),
]);
