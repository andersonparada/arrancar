import { sql } from 'drizzle-orm';
import { check, foreignKey, index, numeric, smallint, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { ALCANCE_DE_BODEGAS } from '../../../inventarios/infraestructura/persistencia/accesos-a-bodegas.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { lotes } from '../../../inventarios/infraestructura/persistencia/lotes.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  aplicacionId: uuid().notNull(),
  localidadId: uuid().notNull(),
  bodegaId: uuid().notNull(),
  articuloId: uuid().notNull(),
  loteId: uuid(),
  cantidad: numeric({ precision: 14, scale: 4 }).notNull(),
  cantidadOriginal: numeric({ precision: 14, scale: 4 }).notNull(),
  unidadOriginalId: uuid(),
  movimientoId: uuid().notNull(),
  costo: numeric({ precision: 14, scale: 2 }).notNull(),
  dosisPorHectarea: numeric({ precision: 14, scale: 4 }),
  diasDeCarencia: smallint(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const llaveDeLaAplicacion = (t: Columnas) =>
  foreignKey({
    name: 'renglones_de_aplicacion_aplicacion_fk',
    columns: [t.aplicacionId, t.empresaId, t.localidadId, t.bodegaId],
    foreignColumns: [aplicaciones.id, aplicaciones.empresaId, aplicaciones.localidadId, aplicaciones.bodegaId],
  });

const llavesDeInventarios = (t: Columnas) => [
  foreignKey({
    name: 'renglones_de_aplicacion_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_aplicacion_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_aplicacion_unidad_fk',
    columns: [t.unidadOriginalId, t.empresaId],
    foreignColumns: [unidades.id, unidades.empresaId],
  }),
  foreignKey({
    name: 'renglones_de_aplicacion_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
];

const reglas = (t: Columnas) => [
  check('renglones_de_aplicacion_cantidad_valida', sql`${t.cantidad} > 0 and ${t.cantidadOriginal} > 0`),
  check('renglones_de_aplicacion_costo_valido', sql`${t.costo} >= 0`),
  check('renglones_de_aplicacion_dosis_valida', sql`${t.dosisPorHectarea} is null or ${t.dosisPorHectarea} > 0`),
  check(
    'renglones_de_aplicacion_carencia_valida',
    sql`${t.diasDeCarencia} is null or ${t.diasDeCarencia} between 0 and 365`,
  ),
];

/**
 * Los insumos de una aplicación, uno por movimiento de salida de Inventarios (`diseno-cultivos.md` §5.10). Copian la
 * localidad y la bodega del padre con su llave compuesta: el alcance no depende de unir la aplicación (S-5, S-6). Solo
 * se agregan: anular la aplicación no cambia sus renglones.
 */
export const renglonesDeAplicacion = esquemaCultivos.table('renglones_de_aplicacion', columnas, (t) => [
  llaveDeLaAplicacion(t),
  ...llavesDeInventarios(t),
  ...reglas(t),
  unique('renglones_de_aplicacion_movimiento_unico').on(t.movimientoId),
  index('renglones_de_aplicacion_aplicacion_idx').on(t.aplicacionId),
  index('renglones_de_aplicacion_articulo_idx').on(t.articuloId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id'),
]);
