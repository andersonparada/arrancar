import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { CAUSAS_DE_RESTO } from '../../../core/contratos/inventarios-restos.contratos.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';

const causasEnSql = sql.raw(CAUSAS_DE_RESTO.map((causa) => `'${causa}'`).join(', '));

type Columnas = Record<
  | 'empresaId'
  | 'documentoDeCompraId'
  | 'lineaDeDocumentoId'
  | 'documentoDeNotaId'
  | 'lineaDeNotaId'
  | 'causa'
  | 'monto'
  | 'motivo'
  | 'fecha'
  | 'vigente'
  | 'devueltoEn'
  | 'creadoEn'
  | 'id',
  AnyPgColumn
>;

/** Cada línea, con su documento y su empresa: una nota no puede citar la línea de otro documento. */
function llaveDeLinea(nombre: string, columnas: [AnyPgColumn, AnyPgColumn, AnyPgColumn]) {
  return foreignKey({
    name: nombre,
    columns: columnas,
    foreignColumns: [lineasDeDocumento.id, lineasDeDocumento.documentoId, lineasDeDocumento.empresaId],
  }).onDelete('cascade');
}

const llaves = (t: Columnas) => [
  llaveDeLinea('restos_descartados_linea_fk', [t.lineaDeDocumentoId, t.documentoDeCompraId, t.empresaId]),
  llaveDeLinea('restos_descartados_nota_fk', [t.lineaDeNotaId, t.documentoDeNotaId, t.empresaId]),
];

const indices = (t: Columnas) => [
  index('restos_descartados_linea_fecha_idx').on(t.lineaDeDocumentoId, t.fecha),
  index('restos_descartados_nota_fecha_idx')
    .on(t.lineaDeNotaId, t.fecha)
    .where(sql`${t.lineaDeNotaId} is not null`),
  index('restos_descartados_documento_idx').on(t.documentoDeCompraId),
  index('restos_descartados_documento_de_nota_idx')
    .on(t.documentoDeNotaId)
    .where(sql`${t.documentoDeNotaId} is not null`),
  index('restos_descartados_recientes_idx')
    .on(t.empresaId, t.creadoEn, t.id)
    .where(sql`${t.vigente}`),
];

const reglas = (t: Columnas) => [
  check('restos_descartados_causa_valida', sql`${t.causa} in (${causasEnSql})`),
  check('restos_descartados_monto_positivo', sql`${t.monto} > 0`),
  check('restos_descartados_motivo_largo', sql`char_length(btrim(${t.motivo})) between 1 and 300`),
  check(
    'restos_descartados_nota_de_la_causa',
    sql`(${t.causa} = 'nota_de_credito') = (${t.lineaDeNotaId} is not null)`,
  ),
  check('restos_descartados_nota_completa', sql`(${t.lineaDeNotaId} is null) = (${t.documentoDeNotaId} is null)`),
  check('restos_descartados_lineas_distintas', sql`${t.lineaDeNotaId} is distinct from ${t.lineaDeDocumentoId}`),
  check('restos_descartados_devolucion', sql`(not ${t.vigente}) = (${t.devueltoEn} is not null)`),
];

/**
 * El resto de una línea del libro que nunca se recibió (INV-5f): sale de lo pendiente solo por su monto, sin quitarle
 * la marca a la línea. La compensación con una nota de crédito es una sola fila con las dos líneas (la factura va en
 * `linea_de_documento_id`), así no queda medio deshecha. La fila no se borra: se devuelve. El IVA no acreditable no se
 * guarda aquí: va en el evento y devolver invierte la partida que hubo.
 */
export const restosDescartados = esquemaInventarios.table(
  'restos_descartados',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    documentoDeCompraId: uuid().notNull(),
    lineaDeDocumentoId: uuid().notNull(),
    documentoDeNotaId: uuid(),
    lineaDeNotaId: uuid(),
    causa: text({ enum: CAUSAS_DE_RESTO }).notNull(),
    monto: numeric({ precision: 14, scale: 2 }).notNull(),
    motivo: text().notNull(),
    /** La mayor entre el día en que se hizo y el inicio de la empresa. */
    fecha: date().notNull(),
    vigente: boolean().default(true).notNull(),
    devueltoEn: timestamp({ withTimezone: true }),
    devueltoPor: uuid(),
    fechaDeDevolucion: date(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...llaves(t), ...indices(t), ...reglas(t), politicaPorEmpresa()],
);
