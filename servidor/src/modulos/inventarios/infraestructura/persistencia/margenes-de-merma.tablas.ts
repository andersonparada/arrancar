import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { RESPALDOS_DE_MARGEN, TIPOS_DE_EMISOR, type RespaldoDeMargen } from '../../dominio/margen-de-merma.js';
import type { TipoDeEmisor } from '../../dominio/margen-de-merma.js';
import { enSql, largo } from './ajustes.reglas.js';
import { articulos } from './articulos.tablas.js';
import { bodegas } from './bodegas.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  respaldo: text().$type<RespaldoDeMargen>().notNull(),
  emisor: text(),
  tipoDeEmisor: text().$type<TipoDeEmisor>(),
  profesion: text(),
  colegiado: text(),
  esIndependiente: boolean().notNull().default(false),
  fechaDelDictamen: date({ mode: 'string' }),
  archivoId: uuid(),
  valeDesde: date({ mode: 'string' }).notNull(),
  valeHasta: date({ mode: 'string' }).notNull(),
  /** El dictamen no traía fecha de fin: la puso la empresa, no la ley. */
  finPuestoPorLaEmpresa: boolean().notNull().default(false),
  condiciones: text(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglasDelDictamen = (t: Columnas) => [
  check('margenes_de_merma_respaldo', sql`${t.respaldo} in (${enSql(RESPALDOS_DE_MARGEN)})`),
  check('margenes_de_merma_tipo_de_emisor', sql`${t.tipoDeEmisor} in (${enSql(TIPOS_DE_EMISOR)})`),
  check(
    'margenes_de_merma_dictamen_completo',
    sql`${t.respaldo} <> 'dictamen' or (${t.emisor} is not null and ${t.tipoDeEmisor} is not null
      and ${t.fechaDelDictamen} is not null and ${t.archivoId} is not null
      and (${t.tipoDeEmisor} <> 'profesional_independiente' or ${t.esIndependiente}))`,
  ),
];

const reglasDeLargo = (t: Columnas) => [
  check('margenes_de_merma_emisor_largo', sql`${largo(t.emisor, 150)}`),
  check('margenes_de_merma_condiciones_largo', sql`${largo(t.condiciones, 500)}`),
  check('margenes_de_merma_motivo_largo', sql`${largo(t.motivoDeAnulacion, 300)}`),
];

const reglas = (t: Columnas) => [
  ...reglasDelDictamen(t),
  check('margenes_de_merma_vigencia', sql`${t.valeHasta} >= ${t.valeDesde}`),
  check(
    'margenes_de_merma_anulacion_completa',
    sql`num_nulls(${t.anuladoEn}, ${t.anuladoPor}, ${t.motivoDeAnulacion}) in (0, 3)`,
  ),
  ...reglasDeLargo(t),
];

/**
 * El dictamen de un experto, o un porcentaje de control, con lo que vale (INV-MERMA). No se edita: se anula con motivo
 * y se registra otro.
 */
export const margenesDeMerma = esquemaInventarios.table('margenes_de_merma', columnas, (t) => [
  unique('margenes_de_merma_id_empresa_unico').on(t.id, t.empresaId),
  foreignKey({
    name: 'margenes_de_merma_archivo_fk',
    columns: [t.archivoId, t.empresaId],
    foreignColumns: [archivos.id, archivos.empresaId],
  }),
  index('margenes_de_merma_vigencia_idx')
    .on(t.empresaId, t.valeDesde, t.valeHasta)
    .where(sql`${t.anuladoEn} is null`),
  index('margenes_de_merma_archivo_idx')
    .on(t.archivoId)
    .where(sql`${t.archivoId} is not null`),
  ...reglas(t),
  politicaPorEmpresa(),
]);

type LlavesDelArticulo = Record<'empresaId' | 'margenId' | 'articuloId' | 'bodegaId', AnyPgColumn>;

const llavesDelArticulo = (t: LlavesDelArticulo) => [
  foreignKey({
    name: 'articulos_del_margen_margen_fk',
    columns: [t.margenId, t.empresaId],
    foreignColumns: [margenesDeMerma.id, margenesDeMerma.empresaId],
  }),
  foreignKey({
    name: 'articulos_del_margen_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'articulos_del_margen_bodega_fk',
    columns: [t.bodegaId, t.empresaId],
    foreignColumns: [bodegas.id, bodegas.empresaId],
  }),
];

/** Los artículos que cubre cada margen, con su porcentaje sobre lo vendido. Solo se agregan. */
export const articulosDelMargen = esquemaInventarios.table(
  'articulos_del_margen',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    margenId: uuid().notNull(),
    articuloId: uuid().notNull(),
    /** Nula: todas las bodegas. */
    bodegaId: uuid(),
    porcentaje: numeric({ precision: 6, scale: 3 }).notNull(),
    /** Cómo se convirtió, si el experto usó otra base. */
    conversion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('articulos_del_margen_id_empresa_unico').on(t.id, t.empresaId),
    unique('articulos_del_margen_unico').on(t.margenId, t.articuloId, t.bodegaId).nullsNotDistinct(),
    ...llavesDelArticulo(t),
    index('articulos_del_margen_articulo_idx').on(t.articuloId),
    index('articulos_del_margen_bodega_idx')
      .on(t.bodegaId)
      .where(sql`${t.bodegaId} is not null`),
    check('articulos_del_margen_porcentaje', sql`${t.porcentaje} > 0 and ${t.porcentaje} <= 100`),
    check('articulos_del_margen_conversion_largo', sql`${largo(t.conversion, 300)}`),
    politicaPorEmpresa(),
  ],
);
