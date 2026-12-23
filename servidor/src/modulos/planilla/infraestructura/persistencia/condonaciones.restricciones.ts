import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { novedades } from './novedades.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'descuentoId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'origen'
  | 'fecha'
  | 'monto'
  | 'saldoDesconocido'
  | 'motivo'
  | 'tratamiento'
  | 'novedadId'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'motivoDeAnulacion'
  | 'anuladaPor'
  | 'anuladaEn',
  AnyPgColumn
>;

/** La del descuento sigue su localidad y su grupo (`on update cascade`), como la de los abonos (§37.4). */
export const llavesDeCondonacion = (t: Columnas) => [
  foreignKey({
    name: 'condonaciones_descuento_fk',
    columns: [t.descuentoId, t.localidadId, t.grupoDePagoId, t.empresaId],
    foreignColumns: [
      descuentosProgramados.id,
      descuentosProgramados.localidadId,
      descuentosProgramados.grupoDePagoId,
      descuentosProgramados.empresaId,
    ],
  }).onUpdate('cascade'),
  foreignKey({
    name: 'condonaciones_novedad_fk',
    columns: [t.novedadId, t.empresaId],
    foreignColumns: [novedades.id, novedades.empresaId],
  }),
];

export const indicesDeCondonacion = (t: Columnas) => [
  index('condonaciones_descuento_idx').on(t.descuentoId),
  index('condonaciones_fecha_idx').on(t.empresaId, t.fecha),
  uniqueIndex('condonaciones_novedad_unico')
    .on(t.novedadId)
    .where(sql`${t.novedadId} is not null`),
];

/** El monto o «desconocido», y la novedad del ingreso si y solo si el tratamiento la genera (§37.5 f). */
export const reglasDeCondonacion = (t: Columnas) => [
  check('condonaciones_origen_valido', sql`${t.origen} in ('terminar', 'anular', 'corregir')`),
  check('condonaciones_tratamiento_valido', sql`${t.tratamiento} in ('ingreso_afecto_en_planilla', 'solo_avisar')`),
  check(
    'condonaciones_monto_o_desconocido',
    sql`(${t.monto} is null) = ${t.saldoDesconocido} and (${t.monto} is null or ${t.monto} > 0)`,
  ),
  check('condonaciones_motivo_largo', sql`char_length(trim(${t.motivo})) between 10 and 300`),
  check(
    'condonaciones_ingreso_segun_tratamiento',
    sql`(${t.tratamiento} = 'ingreso_afecto_en_planilla' and ${t.monto} is not null) = (${t.novedadId} is not null)`,
  ),
  check(
    'condonaciones_estado_y_anulacion',
    sql`(${t.estado} = 'vigente' and ${t.fechaDeAnulacion} is null and ${t.motivoDeAnulacion} is null
        and ${t.anuladaPor} is null and ${t.anuladaEn} is null)
      or (${t.estado} = 'anulada' and ${t.fechaDeAnulacion} is not null and ${t.anuladaPor} is not null
        and ${t.anuladaEn} is not null and ${t.motivoDeAnulacion} is not null
        and char_length(trim(${t.motivoDeAnulacion})) between 10 and 300)`,
  ),
];
