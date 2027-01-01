import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { facturasDeEntradas } from '../../../inventarios/infraestructura/persistencia/ligas.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { LARGO_DEL_MOTIVO } from '../../dominio/reglas-de-la-orden.js';
import { esquemaCompras } from './esquema.tablas.js';
import { lineasDeOrdenes } from './lineas.tablas.js';
import { ordenes } from './ordenes.tablas.js';

const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

const columnas = {
  id: idPrimario(),
  empresaId: empresaId(),
  /** Lo que se ligó de una sola vez: se desliga junto. */
  ligaId: uuid().notNull(),
  ordenId: uuid().notNull(),
  lineaDeOrdenId: uuid().notNull(),
  documentoDeCompraId: uuid().notNull(),
  lineaDeDocumentoId: uuid().notNull(),
  /** En la unidad de la orden; cero en una nota por precio. */
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  total: numeric({ precision: 14, scale: 2 }).notNull(),
  costo: numeric({ precision: 14, scale: 2 }).notNull(),
  /** Solo en otra moneda. */
  totalEnMoneda: numeric({ precision: 14, scale: 2 }),
  signo: smallint().notNull(),
  /** En una nota por cantidad: si lo van a reponer. */
  repone: boolean(),
  vigente: boolean().notNull().default(true),
  /** La liga que dejó en Inventarios, si la mercadería ya había entrado. */
  facturaDeEntradaId: uuid(),
  /** Las de lo que llegó después de ligar: se desligan junto con la primera. */
  ligasDeBodegaPosteriores: uuid()
    .array()
    .notNull()
    .default(sql`'{}'::uuid[]`),
  claveDeIdempotencia: uuid().notNull(),
  hashDelContenido: text().notNull(),
  /** Lo que se le dijo a quien ligó: repetir la solicitud lo vuelve a decir. */
  avisos: text()
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  soltadaPor: uuid(),
  soltadaEn: timestamp({ withTimezone: true }),
  motivoDeSoltar: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check('facturas_de_ordenes_signo', sql`${t.signo} in (1, -1)`),
  check(
    'facturas_de_ordenes_cantidades',
    sql`${t.cantidad} >= 0 and ${t.total} > 0 and ${t.costo} >= 0 and ${t.costo} <= ${t.total}`,
  ),
  check('facturas_de_ordenes_reposicion', sql`(${t.repone} is not null) = (${t.signo} = -1 and ${t.cantidad} > 0)`),
  check(
    'facturas_de_ordenes_soltada_completa',
    sql`${t.vigente} = (${t.soltadaPor} is null) and (${t.soltadaPor} is null) = (${t.soltadaEn} is null) and (${t.soltadaEn} is null) = (${t.motivoDeSoltar} is null)`,
  ),
  check('facturas_de_ordenes_motivo_largo', textoRecortado(t.motivoDeSoltar, LARGO_DEL_MOTIVO)),
];

const llavesDelDocumento = (t: Columnas) => [
  // En cascada solo alcanza a quien elimina el documento con Órdenes de compra apagado: encendido, se lo impide.
  foreignKey({
    name: 'facturas_de_ordenes_documento_fk',
    columns: [t.documentoDeCompraId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'facturas_de_ordenes_linea_de_documento_fk',
    columns: [t.lineaDeDocumentoId, t.documentoDeCompraId, t.empresaId],
    foreignColumns: [lineasDeDocumento.id, lineasDeDocumento.documentoId, lineasDeDocumento.empresaId],
  }).onDelete('cascade'),
];

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'facturas_de_ordenes_orden_fk',
    columns: [t.ordenId, t.empresaId],
    foreignColumns: [ordenes.id, ordenes.empresaId],
  }),
  // Se revisa al confirmar: corregir la orden vuelve a escribir sus líneas con el mismo id.
  foreignKey({
    name: 'facturas_de_ordenes_linea_fk',
    columns: [t.lineaDeOrdenId, t.empresaId],
    foreignColumns: [lineasDeOrdenes.id, lineasDeOrdenes.empresaId],
  }),
  foreignKey({
    name: 'facturas_de_ordenes_liga_de_entrada_fk',
    columns: [t.facturaDeEntradaId, t.empresaId],
    foreignColumns: [facturasDeEntradas.id, facturasDeEntradas.empresaId],
  }),
];

const indices = (t: Columnas) => [
  uniqueIndex('facturas_de_ordenes_vigente_unica')
    .on(t.lineaDeOrdenId, t.lineaDeDocumentoId)
    .where(sql`${t.vigente}`),
  uniqueIndex('facturas_de_ordenes_clave_unica').on(
    t.empresaId,
    t.claveDeIdempotencia,
    t.lineaDeOrdenId,
    t.lineaDeDocumentoId,
  ),
  index('facturas_de_ordenes_empresa_idx').on(t.empresaId),
  index('facturas_de_ordenes_liga_idx').on(t.ligaId),
  index('facturas_de_ordenes_orden_idx').on(t.ordenId, t.empresaId),
  index('facturas_de_ordenes_linea_idx').on(t.lineaDeOrdenId, t.empresaId),
  index('facturas_de_ordenes_documento_idx').on(t.documentoDeCompraId, t.empresaId),
  index('facturas_de_ordenes_linea_de_documento_idx').on(t.lineaDeDocumentoId),
  index('facturas_de_ordenes_liga_de_entrada_idx').on(t.facturaDeEntradaId, t.empresaId),
];

/** Lo facturado de cada línea de una orden; no se borra: se suelta. */
export const facturasDeOrdenes = esquemaCompras.table('facturas_de_ordenes', columnas, (t) => [
  ...reglas(t),
  ...llaves(t),
  ...llavesDelDocumento(t),
  ...indices(t),
  politicaPorEmpresa(),
  politicaPorPadreConAlcance({ padre: 'compras.ordenes', hija: 'compras.facturas_de_ordenes', columna: 'orden_id' }),
]);
