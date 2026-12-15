import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { CLASES_DE_DOCUMENTO } from '../../dominio/tipos-de-salida.js';
import { bajas } from './bajas.tablas.js';
import { compras } from './compras.tablas.js';
import { traslados } from './traslados.tablas.js';
import { ventas } from './ventas.tablas.js';

/** Las columnas de `documentos_de_respaldo` que usan sus restricciones (la tabla se pasa a sí misma). */
type Columnas = Record<
  'empresaId' | 'archivoId' | 'clase' | 'numero' | 'emitidoPor' | 'bajaId' | 'compraId' | 'ventaId' | 'trasladoId',
  AnyPgColumn
>;

/** Todas las llaves compuestas llevan `empresa_id`: un documento nunca cruza de empresa. */
export const llavesDeDocumento = (t: Columnas) => [
  foreignKey({
    name: 'documentos_de_respaldo_baja_fk',
    columns: [t.bajaId, t.empresaId],
    foreignColumns: [bajas.id, bajas.empresaId],
  }),
  foreignKey({
    name: 'documentos_de_respaldo_compra_fk',
    columns: [t.compraId, t.empresaId],
    foreignColumns: [compras.id, compras.empresaId],
  }),
  foreignKey({
    name: 'documentos_de_respaldo_venta_fk',
    columns: [t.ventaId, t.empresaId],
    foreignColumns: [ventas.id, ventas.empresaId],
  }),
  foreignKey({
    name: 'documentos_de_respaldo_traslado_fk',
    columns: [t.trasladoId, t.empresaId],
    foreignColumns: [traslados.id, traslados.empresaId],
  }),
];

/** Un documento es de exactamente un dueño y sus textos tienen largo razonable. */
export const reglasDeDocumento = (t: Columnas) => [
  check('documentos_de_respaldo_clase_valida', sql`${t.clase} in (${enSql(CLASES_DE_DOCUMENTO)})`),
  check(
    'documentos_de_respaldo_un_dueno',
    sql`num_nonnulls(${t.bajaId}, ${t.compraId}, ${t.ventaId}, ${t.trasladoId}) = 1`,
  ),
  check('documentos_de_respaldo_numero_largo', sql`char_length(${t.numero}) between 1 and 60`),
  check('documentos_de_respaldo_emisor_largo', sql`char_length(${t.emitidoPor}) between 1 and 120`),
];

/** Un índice parcial por cada dueño posible, y un archivo es de un solo documento. */
export const indicesDeDocumento = (t: Columnas) => [
  index('documentos_de_respaldo_baja_idx')
    .on(t.bajaId)
    .where(sql`${t.bajaId} is not null`),
  index('documentos_de_respaldo_compra_idx')
    .on(t.compraId)
    .where(sql`${t.compraId} is not null`),
  index('documentos_de_respaldo_venta_idx')
    .on(t.ventaId)
    .where(sql`${t.ventaId} is not null`),
  index('documentos_de_respaldo_traslado_idx')
    .on(t.trasladoId)
    .where(sql`${t.trasladoId} is not null`),
  uniqueIndex('documentos_de_respaldo_archivo_unico')
    .on(t.archivoId)
    .where(sql`${t.archivoId} is not null`),
];
