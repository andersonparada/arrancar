import { sql } from 'drizzle-orm';
import { check, foreignKey, index, unique, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import * as datos from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import { FORMAS_DE_PAGO_DE_LABOR } from '../../dominio/datos-de-labor.js';
import type { ColumnasDeUbicacion } from './dias.restricciones.js';
import { formasDeLabor, preciosDeLabor } from './labores.tablas.js';

type Columnas<Nombre extends string> = Record<Nombre, AnyPgColumn>;

type ColumnasDeTarjeta = ColumnasDeUbicacion &
  Columnas<
    | 'id'
    | 'formaDeLaborId'
    | 'orden'
    | 'cadaUnoEnLoSuyo'
    | 'modoDeCantidad'
    | 'totalDelGrupo'
    | 'descripcion'
    | 'moduloDeRubro'
    | 'lugar'
    | 'textoDelLugar'
    | 'generalElegido'
    | 'vigente'
  >;

const reglasDeCantidad = (t: ColumnasDeTarjeta) => [
  check(
    'tarjetas_del_dia_cantidad_valida',
    sql`(${t.modoDeCantidad} is null or ${t.modoDeCantidad} in (${enSql(datos.MODOS_DE_CANTIDAD)})) and (${t.totalDelGrupo} is null or (${t.modoDeCantidad} = 'total_del_grupo' and ${t.totalDelGrupo} > 0)) and not (${t.cadaUnoEnLoSuyo} and ${t.modoDeCantidad} is not distinct from 'total_del_grupo')`,
  ),
  check(
    'tarjetas_del_dia_lugar_valido',
    sql`(${t.moduloDeRubro} is null) = (${t.lugar} is null) and (${t.moduloDeRubro} is null or ${t.moduloDeRubro} = 'cultivos')`,
  ),
  check('tarjetas_del_dia_general_valido', sql`not (${t.generalElegido} and ${t.lugar} is not null)`),
  check(
    'tarjetas_del_dia_textos_validos',
    sql`char_length(${t.descripcion}) between 1 and 200 and ${textoRecortado(t.textoDelLugar, 120)}`,
  ),
];

export const reglasDeTarjeta = (t: ColumnasDeTarjeta) => [
  unique('tarjetas_del_dia_id_empresa_unico').on(t.id, t.empresaId),
  unique('tarjetas_del_dia_del_dia_unico').on(t.id, t.diaId, t.empresaId),
  index('tarjetas_del_dia_dia_idx')
    .on(t.diaId)
    .where(sql`${t.vigente}`),
  index('tarjetas_del_dia_forma_idx').on(t.formaDeLaborId),
  foreignKey({
    name: 'tarjetas_del_dia_forma_fk',
    columns: [t.formaDeLaborId, t.empresaId],
    foreignColumns: [formasDeLabor.id, formasDeLabor.empresaId],
  }),
  check('tarjetas_del_dia_orden_valido', sql`${t.orden} between 1 and 30`),
  ...reglasDeCantidad(t),
];

type ColumnasDeRenglon = ColumnasDeUbicacion &
  Columnas<
    | 'id'
    | 'tarjetaId'
    | 'asistenciaId'
    | 'trabajadorId'
    | 'parte'
    | 'horas'
    | 'cantidad'
    | 'forma'
    | 'unidad'
    | 'usaJornalDeLaPersona'
    | 'precio'
    | 'precioDeLaborId'
    | 'precioPendiente'
    | 'novedadId'
    | 'vigente'
  >;

const reglasDePago = (t: ColumnasDeRenglon) => [
  check(
    'renglones_del_dia_datos_segun_forma',
    sql`${t.forma} in (${enSql(FORMAS_DE_PAGO_DE_LABOR)}) and (${t.forma} = 'hora') = (${t.horas} is not null) and (${t.forma} <> 'hora' or ${t.cantidad} is null) and (${t.horas} is null or (${t.horas} > 0 and ${t.horas} <= 24)) and (${t.cantidad} is null or ${t.cantidad} > 0) and (${t.forma} = 'destajo') = (${t.unidad} is not null)`,
  ),
  check('renglones_del_dia_parte_valida', sql`${t.parte} between 0 and 1`),
  check('renglones_del_dia_precio_o_pendiente', sql`not (${t.precioPendiente} and ${t.precio} is not null)`),
];

const indicesDeRenglon = (t: ColumnasDeRenglon) => [
  uniqueIndex('renglones_del_dia_unico')
    .on(t.tarjetaId, t.trabajadorId)
    .where(sql`${t.vigente}`),
  index('renglones_del_dia_asistencia_idx').on(t.asistenciaId),
  index('renglones_del_dia_precio_idx')
    .on(t.precioDeLaborId)
    .where(sql`${t.precioDeLaborId} is not null`),
  index('renglones_del_dia_novedad_idx')
    .on(t.novedadId)
    .where(sql`${t.novedadId} is not null`),
  index('renglones_del_dia_trabajador_idx')
    .on(t.trabajadorId, t.diaId)
    .where(sql`${t.vigente}`),
  index('renglones_del_dia_pendientes_idx')
    .on(t.empresaId, t.tarjetaId)
    .where(sql`${t.vigente} and (${t.precioPendiente} or (${t.forma} = 'destajo' and ${t.cantidad} is null))`),
];

export const reglasDeRenglon = (t: ColumnasDeRenglon) => [
  ...indicesDeRenglon(t),
  foreignKey({
    name: 'renglones_del_dia_precio_fk',
    columns: [t.precioDeLaborId, t.empresaId],
    foreignColumns: [preciosDeLabor.id, preciosDeLabor.empresaId],
  }),
  ...reglasDePago(t),
];
