import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  numeric,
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
import { renglones } from './renglones.tablas.js';
import { versiones } from './versiones.tablas.js';

const comunes = () => ({
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  ...marcasDeTiempo,
  ...autoria,
});

/**
 * Lo preparado para una línea vendida (`PRODUCCION.md` §6.4). La venta y su línea van sin llave: Ventas no es una
 * dependencia. Ninguna ruta de Producción las devuelve.
 */
export const preparaciones = esquemaProduccion.table(
  'preparaciones',
  {
    ...comunes(),
    ventaId: uuid().notNull(),
    lineaDeVentaId: uuid().notNull(),
    versionId: uuid().notNull(),
    cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
    vigente: boolean().notNull().default(true),
  },
  (t) => [
    foreignKey({
      name: 'preparaciones_version_fk',
      columns: [t.versionId, t.empresaId],
      foreignColumns: [versiones.id, versiones.empresaId],
    }),
    unique('preparaciones_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('preparaciones_linea_vigente_unica')
      .on(t.lineaDeVentaId)
      .where(sql`${t.vigente}`),
    index('preparaciones_venta_idx').on(t.ventaId),
    index('preparaciones_version_idx').on(t.versionId),
    check('preparaciones_cantidad_positiva', sql`${t.cantidad} > 0`),
    politicaPorEmpresa(),
  ],
);

type ColumnasDelRenglon = Record<'empresaId' | 'preparacionId' | 'renglonId' | 'articuloId' | 'unidadId', AnyPgColumn>;

const llavesDelRenglon = (t: ColumnasDelRenglon) => [
  foreignKey({
    name: 'renglones_de_preparacion_fk',
    columns: [t.preparacionId, t.empresaId],
    foreignColumns: [preparaciones.id, preparaciones.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_preparacion_renglon_fk',
    columns: [t.renglonId, t.empresaId],
    foreignColumns: [renglones.id, renglones.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_preparacion_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_preparacion_unidad_fk',
    columns: [t.unidadId, t.empresaId],
    foreignColumns: [unidades.id, unidades.empresaId],
  }),
];

/** Cada ingrediente de una preparación, en la unidad base de su artículo. No guarda costo: está en el kardex. */
export const renglonesDePreparacion = esquemaProduccion.table(
  'renglones_de_preparacion',
  {
    ...comunes(),
    preparacionId: uuid().notNull(),
    renglonId: uuid().notNull(),
    articuloId: uuid().notNull(),
    cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
    unidadId: uuid().notNull(),
    /** Las porciones de la receta que son, en toda la línea; nulo en lo anotado antes de poder elegir. */
    veces: numeric({ precision: 14, scale: 4 }),
    /** «Sin cereza»: se anota lo que habría salido, pero no sale. */
    quitado: boolean().notNull().default(false),
  },
  (t) => [
    ...llavesDelRenglon(t),
    index('renglones_de_preparacion_preparacion_idx').on(t.preparacionId),
    index('renglones_de_preparacion_renglon_idx').on(t.renglonId),
    index('renglones_de_preparacion_articulo_idx').on(t.articuloId),
    index('renglones_de_preparacion_unidad_idx').on(t.unidadId),
    check('renglones_de_preparacion_cantidad_positiva', sql`${t.cantidad} > 0`),
    politicaPorEmpresa(),
  ],
);
