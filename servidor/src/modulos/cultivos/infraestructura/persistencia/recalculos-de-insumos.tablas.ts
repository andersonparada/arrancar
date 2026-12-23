import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  numeric,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/**
 * Qué se hizo con la diferencia: al costo del ciclo (abierto), a variación (ya cerrado) o `desde_variacion` (lo que volvió al
 * ciclo al reabrirlo).
 */
export type TratamientoDeRecalculo = 'al_ciclo' | 'a_variacion' | 'desde_variacion';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  aplicacionId: uuid().notNull(),
  localidadId: uuid().notNull(),
  movimientoId: uuid().notNull(),
  /** El evento de Inventarios que hizo revisar el insumo; nulo si lo registró la propia aplicación o una devolución. */
  eventoId: uuid(),
  /** El flete, la rebaja o el ajuste de un cierre cuyo reparto se registró; nulo si es el costo propio. */
  documentoDeCostoId: uuid(),
  /** El recálculo que esta fila devuelve de variación al ciclo. */
  restituyeAId: uuid(),
  fecha: date().notNull(),
  diferencia: numeric({ precision: 14, scale: 2 }).notNull(),
  tratamiento: text().$type<TratamientoDeRecalculo>().notNull(),
  articuloId: uuid().notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check(
    'recalculos_de_insumos_tratamiento_valido',
    sql`${t.tratamiento} in ('al_ciclo', 'a_variacion', 'desde_variacion')`,
  ),
  check('recalculos_de_insumos_diferencia_valida', sql`${t.diferencia} <> 0`),
  check(
    'recalculos_de_insumos_restitucion_valida',
    sql`(${t.restituyeAId} is not null) = (${t.tratamiento} = 'desde_variacion')`,
  ),
  check('recalculos_de_insumos_evento_valido', sql`${t.restituyeAId} is null or ${t.eventoId} is null`),
];

const unicos = (t: Columnas) => [
  uniqueIndex('recalculos_de_insumos_costo_unico')
    .on(t.movimientoId, t.eventoId)
    .where(sql`${t.documentoDeCostoId} is null and ${t.restituyeAId} is null`),
  // Un recálculo se devuelve una sola vez.
  uniqueIndex('recalculos_de_insumos_restituye_unico')
    .on(t.restituyeAId)
    .where(sql`${t.restituyeAId} is not null`),
  index('recalculos_de_insumos_documento_idx')
    .on(t.documentoDeCostoId, t.movimientoId)
    .where(sql`${t.documentoDeCostoId} is not null`),
  index('recalculos_de_insumos_movimiento_idx').on(t.movimientoId),
];

const llaves = (t: Columnas) => [
  foreignKey({
    name: 'recalculos_de_insumos_aplicacion_fk',
    columns: [t.aplicacionId, t.empresaId, t.localidadId],
    foreignColumns: [aplicaciones.id, aplicaciones.empresaId, aplicaciones.localidadId],
  }),
  foreignKey({
    name: 'recalculos_de_insumos_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'recalculos_de_insumos_articulo_fk',
    columns: [t.articuloId, t.empresaId],
    foreignColumns: [articulos.id, articulos.empresaId],
  }),
];

const llavesDelFlete = (t: Columnas) => [
  foreignKey({
    name: 'recalculos_de_insumos_documento_fk',
    columns: [t.documentoDeCostoId, t.empresaId],
    foreignColumns: [documentos.id, documentos.empresaId],
  }),
  foreignKey({
    name: 'recalculos_de_insumos_restituye_fk',
    columns: [t.restituyeAId, t.empresaId, t.localidadId],
    foreignColumns: [t.id, t.empresaId, t.localidadId],
  }),
];

/**
 * Cada diferencia que llegó por `inventarios.costo_recalculado` para un insumo ya aplicado (`diseno-cultivos.md` §5.17).
 * La escriben solo las funciones `security definer`, porque quien registra la compra con fecha anterior puede no ver la
 * localidad del ciclo (S-1). Solo se agrega. Un reparto de flete o rebaja es una fila por documento y salida.
 */
export const recalculosDeInsumos = esquemaCultivos.table('recalculos_de_insumos', columnas, (t) => [
  ...llaves(t),
  ...llavesDelFlete(t),
  ...reglas(t),
  ...unicos(t),
  // Destino de la llave de los ajustes de una división (CU-6e).
  unique('recalculos_de_insumos_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  index('recalculos_de_insumos_aplicacion_idx').on(t.aplicacionId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
