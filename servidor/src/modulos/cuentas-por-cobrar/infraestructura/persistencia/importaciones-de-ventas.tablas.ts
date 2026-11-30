import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { largo, lista, type Cols } from './compartido.js';
import { esquemaCuentasPorCobrar } from './esquema.tablas.js';

export const SUBTIPOS_DE_IMPORTACION = ['xml', 'excel'] as const;
export type SubtipoDeImportacion = (typeof SUBTIPOS_DE_IMPORTACION)[number];

type T = Cols<
  | 'id'
  | 'empresaId'
  | 'subtipo'
  | 'sha256'
  | 'nombreDelArchivo'
  | 'archivoId'
  | 'documentos'
  | 'lineas'
  | 'total'
  | 'emisionDesde'
  | 'emisionHasta'
  | 'parametros'
  | 'creadoEn'
>;

const checksDelLote = (t: T) => [
  check('importaciones_de_ventas_subtipo_valido', sql`${t.subtipo} in (${lista(SUBTIPOS_DE_IMPORTACION)})`),
  check('importaciones_de_ventas_sha256_valido', sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
  largo('importaciones_de_ventas_nombre_largo', t.nombreDelArchivo, 200),
  check('importaciones_de_ventas_archivo_en_excel', sql`(${t.subtipo} = 'excel') = (${t.archivoId} is not null)`),
  check('importaciones_de_ventas_documentos_positivos', sql`${t.documentos} > 0 and ${t.lineas} >= ${t.documentos}`),
  check('importaciones_de_ventas_total_positivo', sql`${t.total} > 0`),
  check('importaciones_de_ventas_fechas_en_orden', sql`${t.emisionDesde} <= ${t.emisionHasta}`),
  check('importaciones_de_ventas_parametros_objeto', sql`jsonb_typeof(${t.parametros}) = 'object'`),
];

/**
 * El lote de una importación de ventas ya certificadas en otro sistema (§25.20): solo rastro. Sin `update` ni `delete`:
 * los contadores y las fechas se calculan antes de insertar y se comparan al final con lo creado. El mismo archivo no
 * se importa dos veces (`sha256` único), pero eso es una comodidad: el control real es el único por autorización de
 * `certificaciones_fel`.
 */
export const importacionesDeVentas = esquemaCuentasPorCobrar.table(
  'importaciones_de_ventas',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    subtipo: text().$type<SubtipoDeImportacion>().notNull(),
    sha256: text().notNull(),
    nombreDelArchivo: text().notNull(),
    archivoId: uuid(),
    fechaDeInicio: date().notNull(),
    documentos: integer().notNull(),
    lineas: integer().notNull(),
    total: numeric({ precision: 14, scale: 2 }).notNull(),
    emisionDesde: date().notNull(),
    emisionHasta: date().notNull(),
    parametros: jsonb().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'importaciones_de_ventas_archivo_fk',
      columns: [t.archivoId, t.empresaId],
      foreignColumns: [archivos.id, archivos.empresaId],
    }),
    unique('importaciones_de_ventas_id_empresa_unico').on(t.id, t.empresaId),
    unique('importaciones_de_ventas_sha256_unico').on(t.empresaId, t.sha256),
    uniqueIndex('importaciones_de_ventas_archivo_unico')
      .on(t.archivoId)
      .where(sql`${t.archivoId} is not null`),
    index('importaciones_de_ventas_creado_idx').on(t.empresaId, t.creadoEn),
    ...checksDelLote(t),
    politicaPorEmpresa(),
  ],
);
