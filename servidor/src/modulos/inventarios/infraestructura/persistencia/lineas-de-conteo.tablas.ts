import { sql } from 'drizzle-orm';
import {
  boolean,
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
import { articulos } from './articulos.tablas.js';
import { conteos } from './conteos.tablas.js';
import { reglasDeLineaDeConteo } from './conteos.reglas.js';
import { esquemaInventarios } from './esquema.tablas.js';
import { SIN_LOTE } from './existencias.tablas.js';
import { lotes } from './lotes.tablas.js';

type Columnas = Record<'empresaId' | 'conteoId' | 'articuloId' | 'loteId' | 'loteClave' | 'contado', AnyPgColumn>;

/** La clave primaria y las llaves compuestas con la empresa: conteo, artículo y lote. */
const llaves = (t: Columnas) => [
  primaryKey({ name: 'lineas_de_conteo_pk', columns: [t.empresaId, t.conteoId, t.articuloId, t.loteClave] }),
  foreignKey({
    name: 'lineas_de_conteo_conteo_fk',
    columns: [t.conteoId, t.empresaId],
    foreignColumns: [conteos.id, conteos.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_conteo_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'lineas_de_conteo_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
];

/**
 * Cada artículo (y lote) de un conteo (§5.18): su existencia teórica congelada, la que había al cerrarlo y lo que se
 * contó. Se leen siempre unidas a su conteo, que lleva la seguridad por bodega.
 */
export const lineasDeConteo = esquemaInventarios.table(
  'lineas_de_conteo',
  {
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    conteoId: uuid().notNull(),
    articuloId: uuid().notNull(),
    loteId: uuid(),
    loteClave: uuid().notNull().default(SIN_LOTE),
    existenciaTeorica: numeric({ precision: 16, scale: 4 }).notNull(),
    /** La existencia de la bodega al cerrar el conteo (la teórica más lo movido si la bodega no se bloqueó). */
    existenciaAlCerrar: numeric({ precision: 16, scale: 4 }),
    contado: numeric({ precision: 16, scale: 4 }),
    contadoEn: timestamp({ withTimezone: true }),
    contadoPor: uuid(),
    leidoPorCodigo: boolean().notNull().default(false),
    observacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llaves(t),
    index('lineas_de_conteo_pendientes_idx')
      .on(t.conteoId)
      .where(sql`${t.contado} is null`),
    index('lineas_de_conteo_articulo_idx').on(t.articuloId),
    check('lineas_de_conteo_clave_del_lote', sql`${t.loteClave} = coalesce(${t.loteId}, '${sql.raw(SIN_LOTE)}'::uuid)`),
    ...reglasDeLineaDeConteo(t),
    politicaPorEmpresa(),
  ],
);
