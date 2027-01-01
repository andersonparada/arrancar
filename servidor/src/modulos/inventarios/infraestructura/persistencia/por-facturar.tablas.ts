import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  primaryKey,
  smallint,
  text,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ORIGENES_DEL_COSTO, TRATAMIENTOS_DE_IVA } from '../../dominio/estimacion-de-costo.js';
import type { OrigenDelCosto, TratamientoDeIva } from '../../dominio/estimacion-de-costo.js';
import { articulos } from './articulos.tablas.js';
import { documentos } from './documentos.tablas.js';
import { esquemaInventarios } from './esquema.tablas.js';
import { lotes } from './lotes.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { unidades } from './unidades.tablas.js';

/** Las tres tablas de «Me llegó» solo se agregan: la aplicación no las puede cambiar ni borrar. */
const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

/** Con qué se estimó el costo de cada movimiento de una entrada por facturar. No se recalcula después. */
export const entradasPorFacturar = esquemaInventarios.table(
  'entradas_por_facturar',
  {
    movimientoId: uuid().primaryKey(),
    empresaId: empresaId(),
    origenDelCosto: text().$type<OrigenDelCosto>().notNull(),
    montoEscrito: numeric({ precision: 14, scale: 2 }),
    precioConIva: boolean().notNull(),
    tratamientoDeIva: text().$type<TratamientoDeIva>().notNull(),
    regimenDelProveedor: text(),
    regimenDeLaEmpresa: text(),
    ivaEstimado: numeric({ precision: 14, scale: 2 }).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'entradas_por_facturar_movimiento_fk',
      columns: [t.movimientoId, t.empresaId],
      foreignColumns: [movimientos.id, movimientos.empresaId],
    }),
    check('entradas_por_facturar_origen', sql`${t.origenDelCosto} in (${enSql(ORIGENES_DEL_COSTO)})`),
    check('entradas_por_facturar_tratamiento', sql`${t.tratamientoDeIva} in (${enSql(TRATAMIENTOS_DE_IVA)})`),
    check('entradas_por_facturar_iva', sql`${t.ivaEstimado} >= 0`),
    politicaPorEmpresa(),
  ],
);

const columnasSinPrecio = {
  documentoId: uuid().notNull(),
  orden: smallint().notNull(),
  empresaId: empresaId(),
  articuloId: uuid().notNull(),
  loteId: uuid(),
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  cantidadEscrita: numeric({ precision: 14, scale: 4 }).notNull(),
  unidadEscritaId: uuid().notNull(),
  /** Nulo en las líneas a las que les falta el precio. */
  montoEscrito: numeric({ precision: 14, scale: 2 }),
  precioConIva: boolean().notNull(),
  /** Del catálogo del Libro de compras; sin llave: puede estar apagado. */
  combustibleId: uuid(),
  galones: numeric({ precision: 12, scale: 4 }),
  exento: boolean().notNull().default(false),
  /** La línea de la orden de compra que lo pidió; sin llave: el módulo puede estar apagado. */
  lineaDeOrigenId: uuid(),
  ...marcasDeTiempo,
  ...autoria,
};

type ColumnasSinPrecio = Record<keyof typeof columnasSinPrecio, AnyPgColumn>;

const llavesSinPrecio = (t: ColumnasSinPrecio) => [
  foreignKey({
    name: 'renglones_sin_precio_documento_fk',
    columns: [t.documentoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'renglones_sin_precio_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'renglones_sin_precio_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  foreignKey({
    name: 'renglones_sin_precio_unidad_fk',
    columns: [t.unidadEscritaId, t.empresaId],
    foreignColumns: [unidades.id, unidades.empresaId],
  }),
];

/** Lo anotado de una entrada a la que le falta algún precio: todavía no está en el kardex. */
export const renglonesSinPrecio = esquemaInventarios.table('renglones_sin_precio', columnasSinPrecio, (t) => [
  primaryKey({ name: 'renglones_sin_precio_pk', columns: [t.documentoId, t.orden] }),
  ...llavesSinPrecio(t),
  check('renglones_sin_precio_cantidad', sql`${t.cantidad} > 0 and ${t.cantidadEscrita} > 0`),
  check('renglones_sin_precio_monto', sql`${t.montoEscrito} is null or ${t.montoEscrito} > 0`),
  politicaPorEmpresa(),
]);

/** La foto de un vale que se reemplazó, con el motivo: la anterior no se borra. */
export const fotosReemplazadasDeVales = esquemaInventarios.table(
  'fotos_reemplazadas_de_vales',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    documentoId: uuid().notNull(),
    archivoId: uuid().notNull(),
    motivo: text().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'fotos_reemplazadas_documento_fk',
      columns: [t.documentoId, t.empresaId],
      foreignColumns: [documentos.id, documentos.empresaId],
    }),
    foreignKey({
      name: 'fotos_reemplazadas_archivo_fk',
      columns: [t.archivoId, t.empresaId],
      foreignColumns: [archivos.id, archivos.empresaId],
    }),
    index('fotos_reemplazadas_documento_idx').on(t.documentoId),
    check('fotos_reemplazadas_motivo', sql`char_length(btrim(${t.motivo})) between 1 and 300`),
    politicaPorEmpresa(),
  ],
);
