import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  unique,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ClaseDeProducto, OrigenDelPrecio } from '../../dominio/productos.js';
import { esquemaProduccion } from './esquema.tablas.js';
import { ordenes } from './ordenes.tablas.js';
import { versiones } from './versiones.tablas.js';

type ColumnasDeProducto = Record<'empresaId' | 'articuloId' | 'unidadId', AnyPgColumn>;

const llavesDeInventarios = (tabla: string, t: ColumnasDeProducto) => [
  foreignKey({
    name: `${tabla}_articulo_fk`,
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: `${tabla}_unidad_fk`,
    columns: [t.unidadId, t.empresaId],
    foreignColumns: [unidades.id, unidades.empresaId],
  }),
];

const comunes = () => ({
  id: idPrimario(),
  orden: smallint().notNull(),
  articuloId: uuid().notNull(),
  unidadId: uuid().notNull(),
  clase: text().$type<ClaseDeProducto>().notNull(),
  ...marcasDeTiempo,
  ...autoria,
});

const columnasDeVersion = {
  ...comunes(),
  // Sin cascada: se borra con su versión; así el disparador de lo publicado no estorba al borrar.
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id),
  versionId: uuid().notNull(),
  /** Por unidad base, como se cobra. Nulo mientras no lo escriba quien ve costos. */
  precioDeReferencia: numeric({ precision: 14, scale: 4 }),
  /** En régimen general el precio lleva IVA, salvo que se diga que no. */
  sinIva: boolean().notNull().default(false),
  /** El precio de Ventas no se toma (está rebajado para terminarlo, o una oferta no debe mover el costo). */
  usarSiemprePrecio: boolean().notNull().default(false),
  diasDeVida: smallint(),
};

type ColumnasDeVersion = Record<keyof typeof columnasDeVersion, AnyPgColumn>;

const reglasDeVersion = (t: ColumnasDeVersion) => [
  unique('productos_de_version_orden_unico').on(t.versionId, t.orden),
  unique('productos_de_version_articulo_unico').on(t.versionId, t.articuloId),
  index('productos_de_version_articulo_idx').on(t.articuloId),
  index('productos_de_version_unidad_idx').on(t.unidadId),
  check('productos_de_version_clase', sql`${t.clase} in ('principal', 'subproducto')`),
  check('productos_de_version_precio', sql`${t.precioDeReferencia} > 0`),
  check('productos_de_version_dias_de_vida', sql`${t.diasDeVida} > 0`),
];

/** Qué suele salir de una receta que da varios productos; lo publicado no se cambia (disparador). */
export const productosDeVersion = esquemaProduccion.table('productos_de_version', columnasDeVersion, (t) => [
  foreignKey({
    name: 'productos_de_version_version_fk',
    columns: [t.versionId, t.empresaId],
    foreignColumns: [versiones.id, versiones.empresaId],
  }).onDelete('cascade'),
  ...llavesDeInventarios('productos_de_version', t),
  ...reglasDeVersion(t),
  politicaPorEmpresa(),
]);

const columnasDeOrden = {
  ...comunes(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  ordenId: uuid().notNull(),
  cantidadBuena: numeric({ precision: 14, scale: 4 }).notNull(),
  cantidadDanada: numeric({ precision: 14, scale: 4 }).notNull().default('0'),
  /** Por unidad base y sin IVA en régimen general; nulo con un solo producto. */
  precioUsado: numeric({ precision: 14, scale: 6 }),
  origenDelPrecio: text().$type<OrigenDelPrecio>(),
  /** El peso con que se repartió el costo; nulo con un solo producto. */
  valorDeReparto: numeric({ precision: 14, scale: 2 }),
  costo: numeric({ precision: 14, scale: 2 }).notNull(),
  loteId: uuid(),
  venceEl: date({ mode: 'string' }),
  /** La entrada del kardex; sin llave, como en `consumos_de_orden`. */
  movimientoId: uuid().notNull(),
};

type ColumnasDeOrden = Record<keyof typeof columnasDeOrden, AnyPgColumn>;

const reglasDeOrden = (t: ColumnasDeOrden) => [
  unique('productos_de_orden_orden_unico').on(t.ordenId, t.orden),
  unique('productos_de_orden_articulo_unico').on(t.ordenId, t.articuloId),
  unique('productos_de_orden_id_empresa_unico').on(t.id, t.empresaId),
  index('productos_de_orden_articulo_idx').on(t.articuloId),
  index('productos_de_orden_unidad_idx').on(t.unidadId),
  index('productos_de_orden_movimiento_idx').on(t.movimientoId),
  index('productos_de_orden_lote_idx')
    .on(t.loteId)
    .where(sql`${t.loteId} is not null`),
  check('productos_de_orden_clase', sql`${t.clase} in ('principal', 'subproducto')`),
  check(
    'productos_de_orden_cantidades',
    sql`${t.cantidadBuena} >= 0 and ${t.cantidadDanada} >= 0 and ${t.cantidadBuena} + ${t.cantidadDanada} > 0`,
  ),
  check('productos_de_orden_montos', sql`${t.costo} >= 0 and ${t.precioUsado} >= 0 and ${t.valorDeReparto} >= 0`),
  check('productos_de_orden_origen_del_precio', sql`${t.origenDelPrecio} in ('ventas', 'receta')`),
];

/** Lo que salió de cada lote, también de los de un solo producto: costos y reportes tienen así un solo camino. */
export const productosDeOrden = esquemaProduccion.table('productos_de_orden', columnasDeOrden, (t) => [
  foreignKey({
    name: 'productos_de_orden_orden_fk',
    columns: [t.ordenId, t.empresaId],
    foreignColumns: [ordenes.id, ordenes.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'productos_de_orden_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  ...llavesDeInventarios('productos_de_orden', t),
  ...reglasDeOrden(t),
  politicaPorEmpresa(),
  politicaPorPadreConAlcance({ padre: 'produccion.ordenes', hija: 'productos_de_orden', columna: 'orden_id' }),
]);
