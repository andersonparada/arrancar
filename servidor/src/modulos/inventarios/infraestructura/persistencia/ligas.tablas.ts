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
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { documentos as documentosDelLibro } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import { documentos } from './documentos.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** Ligas (ME-LLEGO §4.4): no se borran; solo cambian su vigencia y los datos de quién la deshizo. */
export const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

const columnasDeCabecera = {
  id: idPrimario(),
  empresaId: empresaId(),
  documentoDeCompraId: uuid().notNull(),
  /** La fecha contable de la liga y de su ajuste. */
  fecha: date().notNull(),
  estado: text().$type<'vigente' | 'anulado'>().default('vigente').notNull(),
  /** Por qué el precio facturado se apartó del estimado. */
  motivoDeLaDiferencia: text(),
  anuladoEn: timestamp({ withTimezone: true }),
  anuladoPor: uuid(),
  motivoDeAnulacion: text(),
  /** Con mala señal la pantalla reintenta: la clave dice que es el mismo envío y la huella, que no cambió. */
  claveDeIdempotencia: uuid(),
  hashDelContenido: text(),
  /** Lo que el ajuste dejó en bodega y en lo ya salido, para repetir la respuesta. */
  ajusteEnBodega: numeric({ precision: 14, scale: 2 }).default('0').notNull(),
  ajusteYaSalido: numeric({ precision: 14, scale: 2 }).default('0').notNull(),
  /** Qué módulo la ordenó: solo él la deshace. */
  moduloDeOrigen: text(),
  ...marcasDeTiempo,
  ...autoria,
};

type ColumnasDeCabecera = Record<keyof typeof columnasDeCabecera, AnyPgColumn>;

/** Un envío repetido no liga dos veces. */
const reglasDelEnvio = (t: ColumnasDeCabecera) => [
  uniqueIndex('facturas_de_entradas_clave_unica')
    .on(t.empresaId, t.creadoPor, t.claveDeIdempotencia)
    .where(sql`${t.claveDeIdempotencia} is not null`),
  check(
    'facturas_de_entradas_clave_con_huella',
    sql`(${t.claveDeIdempotencia} is null) = (${t.hashDelContenido} is null)`,
  ),
];

const reglasDeCabecera = (t: ColumnasDeCabecera) => [
  unique('facturas_de_entradas_id_empresa_unico').on(t.id, t.empresaId),
  ...reglasDelEnvio(t),
  foreignKey({
    name: 'facturas_de_entradas_compra_fk',
    columns: [t.documentoDeCompraId, t.empresaId],
    foreignColumns: [documentosDelLibro.id, documentosDelLibro.empresaId],
  }),
  index('facturas_de_entradas_compra_idx').on(t.documentoDeCompraId),
  check('facturas_de_entradas_estado', sql`${t.estado} in ('vigente', 'anulado')`),
  check(
    'facturas_de_entradas_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'facturas_de_entradas_motivos_largo',
    sql`coalesce(char_length(${t.motivoDeAnulacion}), 1) between 1 and 300 and coalesce(char_length(${t.motivoDeLaDiferencia}), 1) between 1 and 300`,
  ),
  politicaPorEmpresa(),
];

/** Una factura, recibo o factura especial ligada a una o varias entradas por facturar. */
export const facturasDeEntradas = esquemaInventarios.table(
  'facturas_de_entradas',
  columnasDeCabecera,
  reglasDeCabecera,
);

const columnasDeRenglon = {
  id: idPrimario(),
  empresaId: empresaId(),
  facturaDeEntradaId: uuid().notNull(),
  /** El movimiento de la entrada por facturar. */
  movimientoId: uuid().notNull(),
  lineaDeDocumentoId: uuid().notNull(),
  documentoDeCompraId: uuid().notNull(),
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  costoRecibido: numeric({ precision: 14, scale: 2 }).notNull(),
  costoFacturado: numeric({ precision: 14, scale: 2 }).notNull(),
  /** El costo adicional o la rebaja por la diferencia; nulo si no la hubo. */
  documentoDeAjusteId: uuid(),
  vigente: boolean().default(true).notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

type ColumnasDeRenglon = Record<keyof typeof columnasDeRenglon, AnyPgColumn>;

const llavesDelRenglon = (t: ColumnasDeRenglon) => [
  foreignKey({
    name: 'renglones_de_facturas_cabecera_fk',
    columns: [t.facturaDeEntradaId, t.empresaId],
    foreignColumns: [facturasDeEntradas.id, facturasDeEntradas.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_facturas_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_facturas_linea_fk',
    columns: [t.lineaDeDocumentoId, t.documentoDeCompraId, t.empresaId],
    foreignColumns: [lineasDeDocumento.id, lineasDeDocumento.documentoId, lineasDeDocumento.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_facturas_ajuste_fk',
    columns: [t.documentoDeAjusteId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
];

export const renglonesDeFacturasDeEntradas = esquemaInventarios.table(
  'renglones_de_facturas_de_entradas',
  columnasDeRenglon,
  (t) => [
    ...llavesDelRenglon(t),
    index('renglones_de_facturas_cabecera_idx').on(t.facturaDeEntradaId),
    index('renglones_de_facturas_movimiento_idx')
      .on(t.movimientoId)
      .where(sql`${t.vigente}`),
    index('renglones_de_facturas_linea_idx')
      .on(t.lineaDeDocumentoId)
      .where(sql`${t.vigente}`),
    check(
      'renglones_de_facturas_montos',
      sql`${t.cantidad} > 0 and ${t.costoRecibido} >= 0 and ${t.costoFacturado} >= 0`,
    ),
    check(
      'renglones_de_facturas_ajuste_solo_si_cambia',
      sql`(${t.costoRecibido} = ${t.costoFacturado}) = (${t.documentoDeAjusteId} is null)`,
    ),
    politicaPorEmpresa(),
  ],
);
