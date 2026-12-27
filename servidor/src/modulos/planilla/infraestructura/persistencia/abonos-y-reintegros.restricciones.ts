import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { autorizacionesDeEmbargos } from './autorizaciones-de-embargos.tablas.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { novedades } from './novedades.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'descuentoId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'fecha'
  | 'tipo'
  | 'forma'
  | 'monto'
  | 'motivo'
  | 'movimientoId'
  | 'recibidoPor'
  | 'novedadId'
  | 'autorizacionId'
  | 'terminoElDescuento'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'motivoDeAnulacion'
  | 'pagadoPor'
  | 'fechaDePago',
  AnyPgColumn
>;

/** El tipo con su forma y lo que cada forma lleva (quien recibió el efectivo, el movimiento de Bancos o la novedad). */
function reglasDeLaForma(t: Columnas) {
  return [
    check(
      'abonos_tipo_y_forma',
      sql`(${t.tipo} = 'abono' and ${t.forma} in ('efectivo', 'deposito'))
        or (${t.tipo} = 'reintegro' and ${t.forma} in ('en_planilla', 'transferencia', 'cheque', 'por_banco', 'efectivo'))`,
    ),
    check(
      'abonos_forma_completa',
      sql`(${t.forma} = 'efectivo' and ${t.recibidoPor} is not null
            and char_length(trim(${t.recibidoPor})) between 3 and 150
            and ${t.movimientoId} is null and ${t.novedadId} is null)
        or (${t.forma} in ('deposito', 'transferencia', 'cheque') and ${t.movimientoId} is not null
            and ${t.recibidoPor} is null and ${t.novedadId} is null)
        or (${t.forma} = 'en_planilla' and ${t.novedadId} is not null
            and ${t.movimientoId} is null and ${t.recibidoPor} is null)
        or (${t.forma} = 'por_banco' and ${t.movimientoId} is null and ${t.recibidoPor} is null and ${t.novedadId} is null)`,
    ),
  ];
}

/** El monto, el motivo, quién termina el descuento y la anulación. */
function reglasDelMovimiento(t: Columnas) {
  return [
    check('abonos_monto_positivo', sql`${t.monto} > 0`),
    check('abonos_motivo_largo', sql`char_length(trim(${t.motivo})) between 10 and 300`),
    check('abonos_termina_solo_el_abono', sql`not ${t.terminoElDescuento} or ${t.tipo} = 'abono'`),
    check(
      'abonos_estado_y_anulacion',
      sql`(${t.estado} in ('vigente', 'por_pagar') and ${t.fechaDeAnulacion} is null and ${t.motivoDeAnulacion} is null)
        or (${t.estado} = 'anulado' and ${t.fechaDeAnulacion} is not null and ${t.motivoDeAnulacion} is not null
            and char_length(trim(${t.motivoDeAnulacion})) between 10 and 300)`,
    ),
  ];
}

/** El reintegro que otra persona paga después por Bancos espera sin movimiento; al pagarse queda quién y cuándo (§37.20). */
function reglasDelPago(t: Columnas) {
  return [
    check(
      'abonos_por_pagar_por_banco',
      sql`(${t.estado} <> 'por_pagar' or ${t.forma} = 'por_banco')
        and (${t.forma} <> 'por_banco' or ${t.estado} in ('por_pagar', 'anulado'))`,
    ),
    check(
      'abonos_pago_del_reintegro',
      sql`(${t.pagadoPor} is null) = (${t.fechaDePago} is null)
        and (${t.fechaDePago} is null or (${t.tipo} = 'reintegro' and ${t.forma} in ('transferencia', 'cheque', 'efectivo')))`,
    ),
  ];
}

/** Las reglas de forma de un abono o un reintegro (`docs/modulos/diseno-planilla.md` §37.4). */
export const reglasDeAbono = (t: Columnas) => [...reglasDeLaForma(t), ...reglasDelMovimiento(t), ...reglasDelPago(t)];

const llaveDeLaAutorizacion = (t: Columnas) =>
  foreignKey({
    name: 'abonos_autorizacion_fk',
    columns: [t.autorizacionId, t.empresaId],
    foreignColumns: [autorizacionesDeEmbargos.id, autorizacionesDeEmbargos.empresaId],
  });

/**
 * Las llaves de un abono o reintegro. La del descuento lleva la localidad y el grupo y sigue al descuento si cambia de
 * condición (`on update cascade`); las acciones de las llaves corren como dueño de la tabla, sin privilegios ni RLS de la
 * aplicación (§37.4).
 */
export const llavesDeAbono = (t: Columnas) => [
  foreignKey({
    name: 'abonos_descuento_fk',
    columns: [t.descuentoId, t.localidadId, t.grupoDePagoId, t.empresaId],
    foreignColumns: [
      descuentosProgramados.id,
      descuentosProgramados.localidadId,
      descuentosProgramados.grupoDePagoId,
      descuentosProgramados.empresaId,
    ],
  }).onUpdate('cascade'),
  foreignKey({
    name: 'abonos_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
  foreignKey({
    name: 'abonos_novedad_fk',
    columns: [t.novedadId, t.empresaId],
    foreignColumns: [novedades.id, novedades.empresaId],
  }),
  llaveDeLaAutorizacion(t),
];

/** Para saber si una autorización de devolver ya se usó. */
export const indiceDeLaAutorizacion = (t: Columnas) =>
  index('abonos_autorizacion_idx')
    .on(t.autorizacionId)
    .where(sql`${t.autorizacionId} is not null`);

/** Por descuento, para la lista y un depósito o una novedad solo sirve a un abono. */
export const indicesDeAbono = (t: Columnas) => [
  index('abonos_descuento_idx').on(t.descuentoId, t.fecha),
  index('abonos_por_pagar_idx')
    .on(t.empresaId, t.fecha)
    .where(sql`${t.estado} = 'por_pagar'`),
  index('abonos_lista_idx').on(t.empresaId, t.tipo, t.fecha),
  uniqueIndex('abonos_movimiento_unico')
    .on(t.movimientoId)
    .where(sql`${t.movimientoId} is not null`),
  uniqueIndex('abonos_novedad_unico')
    .on(t.novedadId)
    .where(sql`${t.novedadId} is not null`),
];
