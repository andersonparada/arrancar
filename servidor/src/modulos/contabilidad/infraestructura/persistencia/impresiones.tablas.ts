import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type PgColumn,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { LIBROS, MODOS_DE_IMPRESION, type Libro, type ModoDeImpresion } from '../../dominio/impresion/libros.js';
import { esquemaContabilidad } from './esquema.tablas.js';

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

const columnasDeImpresiones = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  libro: text().$type<Libro>().notNull(),
  ejercicio: smallint().notNull(),
  desdeMes: smallint().notNull(),
  hastaMes: smallint().notNull(),
  modo: text().$type<ModoDeImpresion>().notNull(),
  folioDesde: integer().notNull(),
  folioHasta: integer().notNull(),
  paginas: integer().notNull(),
  archivoId: uuid().notNull(),
  versionDePlantilla: smallint().notNull(),
  resolucionDeHabilitacion: text(),
  firmantes: jsonb(),
  anexoArchivoId: uuid(),
  anuladaEn: timestamp({ withTimezone: true }),
  anuladaPor: uuid(),
  motivo: text(),
  constanciaArchivoId: uuid(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnasDeImpresiones, PgColumn>;

const reglas = (t: Columnas) => [
  check('impresiones_libro_valido', sql`${t.libro} in (${enSql(LIBROS)})`),
  check('impresiones_modo_valido', sql`${t.modo} in (${enSql(MODOS_DE_IMPRESION)})`),
  check('impresiones_resumido_solo_en_el_diario', sql`${t.modo} = 'detallado' or ${t.libro} = 'diario'`),
  check(
    'impresiones_meses_validos',
    sql`${t.desdeMes} between 1 and 13 and ${t.hastaMes} between 1 and 13 and ${t.desdeMes} <= ${t.hastaMes}`,
  ),
  check('impresiones_folios_validos', sql`${t.folioDesde} >= 1 and ${t.folioHasta} >= ${t.folioDesde}`),
  check('impresiones_paginas_cuadran', sql`${t.paginas} = ${t.folioHasta} - ${t.folioDesde} + 1`),
  check('impresiones_anexo_si_resumido', sql`(${t.modo} = 'resumido') = (${t.anexoArchivoId} is not null)`),
  check(
    'impresiones_constancia_si_anulada',
    sql`(${t.anuladaEn} is null) = (${t.constanciaArchivoId} is null) and (${t.anuladaEn} is null) = (${t.motivo} is null)`,
  ),
  check('impresiones_motivo_largo', sql`${t.motivo} is null or char_length(btrim(${t.motivo})) between 1 and 500`),
];

/** Las llaves compuestas con la empresa hacia los archivos: el PDF, su anexo y la constancia de anulación. */
const llaves = (t: Columnas) => [
  unique('impresiones_id_empresa_unico').on(t.id, t.empresaId),
  foreignKey({
    name: 'impresiones_archivo_fk',
    columns: [t.archivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
  foreignKey({
    name: 'impresiones_anexo_fk',
    columns: [t.anexoArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
  foreignKey({
    name: 'impresiones_constancia_fk',
    columns: [t.constanciaArchivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
];

/**
 * Cada impresión en definitivo de un libro (`docs/modulos/diseno-contabilidad.md` §5.9): el PDF con sus folios, la
 * habilitación y los firmantes que llevó. Una copia no deja fila. Nunca se borra; anular una hoja dañada la marca con su
 * motivo y su constancia, y el folio no se reusa (el único parcial lo garantiza para las vigentes).
 */
export const impresiones = esquemaContabilidad.table('impresiones', columnasDeImpresiones, (t) => [
  ...reglas(t),
  ...llaves(t),
  uniqueIndex('impresiones_folio_unico')
    .on(t.empresaId, t.libro, t.folioDesde)
    .where(sql`${t.anuladaEn} is null`),
  index('impresiones_libro_idx').on(t.empresaId, t.libro, t.ejercicio),
  politicaPorEmpresa(),
]);
