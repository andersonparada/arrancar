import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { esquemaProduccion } from './esquema.tablas.js';
import { versiones } from './versiones.tablas.js';

const comunes = () => ({
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id),
  ...marcasDeTiempo,
  ...autoria,
});

/** Cada ingrediente de una versión; sus artículos (el principal y los sustitutos) van aparte. */
export const renglones = esquemaProduccion.table(
  'renglones',
  {
    ...comunes(),
    versionId: uuid().notNull(),
    orden: smallint().notNull(),
    nombre: text().notNull(),
    veces: smallint().notNull().default(1),
    seEligeAlVender: boolean().notNull().default(false),
    sePuedeQuitar: boolean().notNull().default(false),
    /** La materia prima de una receta de varios productos. */
    esBase: boolean().notNull().default(false),
  },
  (t) => [
    foreignKey({
      name: 'renglones_version_fk',
      columns: [t.versionId, t.empresaId],
      foreignColumns: [versiones.id, versiones.empresaId],
    }).onDelete('cascade'),
    unique('renglones_id_empresa_unico').on(t.id, t.empresaId),
    unique('renglones_orden_unico').on(t.versionId, t.orden),
    check('renglones_nombre_largo', sql`char_length(btrim(${t.nombre})) between 1 and 120`),
    check('renglones_veces', sql`${t.veces} between 1 and 20`),
    uniqueIndex('renglones_una_base')
      .on(t.versionId)
      .where(sql`${t.esBase}`),
    politicaPorEmpresa(),
  ],
);

type Columnas = Record<
  'empresaId' | 'renglonId' | 'articuloId' | 'unidadId' | 'cantidad' | 'mermaPorcentaje' | 'principal',
  AnyPgColumn
>;

const llavesDeArticulo = (t: Columnas) => [
  foreignKey({
    name: 'articulos_de_renglon_renglon_fk',
    columns: [t.renglonId, t.empresaId],
    foreignColumns: [renglones.id, renglones.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'articulos_de_renglon_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'articulos_de_renglon_unidad_fk',
    columns: [t.unidadId, t.empresaId],
    foreignColumns: [unidades.id, unidades.empresaId],
  }),
];

const reglasDeArticulo = (t: Columnas) => [
  unique('articulos_de_renglon_unico').on(t.renglonId, t.articuloId),
  uniqueIndex('articulos_de_renglon_un_principal')
    .on(t.renglonId)
    .where(sql`${t.principal}`),
  index('articulos_de_renglon_articulo_idx').on(t.articuloId),
  index('articulos_de_renglon_unidad_idx').on(t.unidadId),
  check('articulos_de_renglon_cantidad', sql`${t.cantidad} > 0`),
  check('articulos_de_renglon_merma', sql`${t.mermaPorcentaje} between 0 and 99.99`),
];

export const articulosDeRenglon = esquemaProduccion.table(
  'articulos_de_renglon',
  {
    ...comunes(),
    renglonId: uuid().notNull(),
    articuloId: uuid().notNull(),
    cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
    unidadId: uuid().notNull(),
    mermaPorcentaje: numeric({ precision: 5, scale: 2 }).notNull().default('0'),
    principal: boolean().notNull().default(false),
  },
  (t) => [...llavesDeArticulo(t), ...reglasDeArticulo(t), politicaPorEmpresa()],
);
