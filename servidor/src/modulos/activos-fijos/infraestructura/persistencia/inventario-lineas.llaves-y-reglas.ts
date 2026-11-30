import { sql } from 'drizzle-orm';
import { check, foreignKey, index, primaryKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { activos } from './activos.tablas.js';
import { inventarios } from './inventarios.tablas.js';

type Columnas = Record<
  | 'inventarioId'
  | 'activoId'
  | 'empresaId'
  | 'resultado'
  | 'localidadEncontradaId'
  | 'estadoFisico'
  | 'observacion'
  | 'contadoEn'
  | 'cantidadEsperada'
  | 'cantidadEncontrada',
  AnyPgColumn
>;

/** La llave primaria y las llaves compuestas con la empresa: inventario, activo y localidad son de la misma empresa. */
export function llavesDeLinea(t: Columnas) {
  return [
    primaryKey({ name: 'inventario_lineas_pk', columns: [t.inventarioId, t.activoId] }),
    foreignKey({
      name: 'inventario_lineas_inventario_fk',
      columns: [t.inventarioId, t.empresaId],
      foreignColumns: [inventarios.id, inventarios.empresaId],
    }),
    foreignKey({
      name: 'inventario_lineas_activo_fk',
      columns: [t.activoId, t.empresaId],
      foreignColumns: [activos.id, activos.empresaId],
    }),
    foreignKey({
      name: 'inventario_lineas_localidad_fk',
      columns: [t.localidadEncontradaId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
  ];
}

/** Contar por resultado y buscar en qué inventarios está un activo. */
export function indicesDeLinea(t: Columnas) {
  return [
    index('inventario_lineas_resultado_idx').on(t.inventarioId, t.resultado),
    index('inventario_lineas_activo_idx').on(t.activoId),
  ];
}

/** Los checks de §5.13 que la base garantiza aunque se escriba sin pasar por el dominio. */
export function reglasDeLinea(t: Columnas) {
  return [...reglasDelResultado(t), ...reglasDeCantidades(t)];
}

function reglasDelResultado(t: Columnas) {
  return [
    check(
      'inventario_lineas_resultado',
      sql`${t.resultado} in ('pendiente', 'encontrado', 'no_encontrado', 'en_otra_ubicacion')`,
    ),
    check(
      'inventario_lineas_estado_fisico',
      sql`${t.estadoFisico} is null or ${t.estadoFisico} in ('bueno', 'regular', 'malo')`,
    ),
    check(
      'inventario_lineas_localidad_encontrada',
      sql`(${t.resultado} = 'en_otra_ubicacion') = (${t.localidadEncontradaId} is not null)`,
    ),
    check('inventario_lineas_contado', sql`(${t.resultado} <> 'pendiente') = (${t.contadoEn} is not null)`),
    check(
      'inventario_lineas_observacion',
      sql`${t.observacion} is null or char_length(btrim(${t.observacion})) between 1 and 300`,
    ),
  ];
}

function reglasDeCantidades(t: Columnas) {
  return [
    check('inventario_lineas_cantidad_esperada', sql`${t.cantidadEsperada} >= 1`),
    check(
      'inventario_lineas_cantidad_encontrada',
      sql`${t.cantidadEncontrada} is null or (${t.cantidadEncontrada} >= 0 and ${t.resultado} = 'encontrado')`,
    ),
  ];
}
