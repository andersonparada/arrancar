import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, numeric, text, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ajustes } from '../../../inventarios/infraestructura/persistencia/ajustes.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { esquemaProduccion } from './esquema.tablas.js';
import { ordenes } from './ordenes.tablas.js';
import { renglones } from './renglones.tablas.js';

const empresaId = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

type ColumnasDeConsumo = Record<
  | 'empresaId'
  | 'ordenId'
  | 'renglonId'
  | 'articuloId'
  | 'loteId'
  | 'unidadId'
  | 'cantidadEsperada'
  | 'cantidadUsada'
  | 'cantidadPerdida'
  | 'nota',
  AnyPgColumn
>;

const llavesDeConsumo = (t: ColumnasDeConsumo) => [
  foreignKey({
    name: 'consumos_de_orden_fk',
    columns: [t.ordenId, t.empresaId],
    foreignColumns: [ordenes.id, ordenes.empresaId],
  }).onDelete('cascade'),
  foreignKey({
    name: 'consumos_renglon_fk',
    columns: [t.renglonId, t.empresaId],
    foreignColumns: [renglones.id, renglones.empresaId],
  }),
];

const llavesDeInventarios = (t: ColumnasDeConsumo) => [
  foreignKey({
    name: 'consumos_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'consumos_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  foreignKey({
    name: 'consumos_unidad_fk',
    columns: [t.unidadId, t.empresaId],
    foreignColumns: [unidades.id, unidades.empresaId],
  }),
];

const reglasDeConsumo = (t: ColumnasDeConsumo) => [
  unique('consumos_articulo_y_lote_unico').on(t.ordenId, t.articuloId, t.loteId).nullsNotDistinct(),
  check(
    'consumos_cantidades_validas',
    sql`${t.cantidadEsperada} >= 0 and ${t.cantidadUsada} >= 0 and ${t.cantidadPerdida} >= 0
        and ${t.cantidadUsada} + ${t.cantidadPerdida} > 0`,
  ),
  check('consumos_nota_valida', textoRecortado(t.nota, 300)),
];

/** Lo que gastó un lote, en la unidad base: lo usado va al costo y lo perdido, a un ajuste. */
export const consumosDeOrden = esquemaProduccion.table(
  'consumos_de_orden',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    ordenId: uuid().notNull(),
    /** Nulo: no está en la receta. */
    renglonId: uuid(),
    articuloId: uuid().notNull(),
    loteId: uuid(),
    unidadId: uuid().notNull(),
    cantidadEsperada: numeric({ precision: 14, scale: 4 }).notNull(),
    cantidadUsada: numeric({ precision: 14, scale: 4 }).notNull(),
    cantidadPerdida: numeric({ precision: 14, scale: 4 }).notNull(),
    diferenciaConfirmada: boolean().notNull().default(false),
    nota: text(),
    costo: numeric({ precision: 14, scale: 2 }).notNull(),
    movimientoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeConsumo(t),
    ...llavesDeInventarios(t),
    ...reglasDeConsumo(t),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'produccion.ordenes', hija: 'consumos_de_orden', columna: 'orden_id' }),
  ],
);

/** El ajuste de lo que se perdió en un lote: uno por bodega. La causa vive en cada línea del ajuste. */
export const perdidasDeOrden = esquemaProduccion.table(
  'perdidas_de_orden',
  {
    id: idPrimario(),
    empresaId: empresaId(),
    ordenId: uuid().notNull(),
    ajusteId: uuid().notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'perdidas_de_orden_fk',
      columns: [t.ordenId, t.empresaId],
      foreignColumns: [ordenes.id, ordenes.empresaId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'perdidas_ajuste_fk',
      columns: [t.ajusteId, t.empresaId],
      foreignColumns: [ajustes.id, ajustes.empresaId],
    }),
    unique('perdidas_de_orden_ajuste_unico').on(t.ajusteId),
    unique('perdidas_de_orden_unico').on(t.ordenId, t.ajusteId),
    politicaPorEmpresa(),
    politicaPorPadreConAlcance({ padre: 'produccion.ordenes', hija: 'perdidas_de_orden', columna: 'orden_id' }),
  ],
);
