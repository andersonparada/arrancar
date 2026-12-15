import { sql } from 'drizzle-orm';
import { check, date, foreignKey, index, numeric, text, unique, uuid, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { esquemaCultivos } from './esquema.tablas.js';

/** Qué se hizo con la diferencia: al costo del ciclo (abierto) o a variación (ya cerrado). */
export type TratamientoDeRecalculo = 'al_ciclo' | 'a_variacion';

const columnas = {
  id: idPrimario(),
  empresaId: uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' }),
  aplicacionId: uuid().notNull(),
  localidadId: uuid().notNull(),
  movimientoId: uuid().notNull(),
  eventoId: uuid().notNull(),
  fecha: date().notNull(),
  diferencia: numeric({ precision: 14, scale: 2 }).notNull(),
  tratamiento: text().$type<TratamientoDeRecalculo>().notNull(),
  articuloId: uuid().notNull(),
  ...marcasDeTiempo,
  ...autoria,
};

type Columnas = Record<keyof typeof columnas, AnyPgColumn>;

const reglas = (t: Columnas) => [
  check('recalculos_de_insumos_tratamiento_valido', sql`${t.tratamiento} in ('al_ciclo', 'a_variacion')`),
  check('recalculos_de_insumos_diferencia_valida', sql`${t.diferencia} <> 0`),
];

/**
 * Cada diferencia que llegó por `inventarios.costo_recalculado` para un insumo ya aplicado (`diseno-cultivos.md` §5.17).
 * La escribe solo la función `cultivos.registrar_recalculo_de_insumo` (`security definer`), porque quien registra la
 * compra con fecha anterior puede no ver la localidad del ciclo (S-1). Solo se agrega.
 */
export const recalculosDeInsumos = esquemaCultivos.table('recalculos_de_insumos', columnas, (t) => [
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
  ...reglas(t),
  unique('recalculos_de_insumos_evento_unico').on(t.movimientoId, t.eventoId),
  // Destino de la llave de los ajustes de una división (CU-6e).
  unique('recalculos_de_insumos_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
  index('recalculos_de_insumos_aplicacion_idx').on(t.aplicacionId),
  politicaPorEmpresa(),
  politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
]);
