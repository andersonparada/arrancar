import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { ENTREGAS_VISTAS } from '../../dominio/embargos/datos-de-autorizacion.js';
import {
  COINCIDENCIAS_AL_PAGAR,
  ESTADOS_DE_PAGO_DE_RETENCION,
  FORMAS_DE_PAGO_DE_RETENCION,
  SEPARACIONES_DEL_PAGO,
} from '../../dominio/embargos/datos-de-pago-de-retencion.js';
import { listaSql } from './alcance-de-descuento.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'cuentaId'
  | 'deEmbargo'
  | 'descuentoId'
  | 'localidadId'
  | 'grupoDePagoId'
  | 'beneficiarioTerceroId'
  | 'entrega'
  | 'receptor'
  | 'cuentaDeEntrega'
  | 'forma'
  | 'movimientoId'
  | 'medioReal'
  | 'pagador'
  | 'referenciaDelMedio'
  | 'fecha'
  | 'monto'
  | 'comprobanteNumero'
  | 'comprobanteFecha'
  | 'separacion'
  | 'motivoDeSeparacion'
  | 'coincidencias'
  | 'estado'
  | 'fechaDeAnulacion'
  | 'motivoDeAnulacion'
  | 'anuladoPor'
  | 'anuladoEn',
  AnyPgColumn
>;

export const llavesDePagoDeRetencion = (t: Columnas) => [
  foreignKey({
    name: 'pagos_de_retenciones_descuento_fk',
    columns: [t.descuentoId, t.localidadId, t.grupoDePagoId, t.empresaId],
    foreignColumns: [
      descuentosProgramados.id,
      descuentosProgramados.localidadId,
      descuentosProgramados.grupoDePagoId,
      descuentosProgramados.empresaId,
    ],
  }).onUpdate('cascade'),
  foreignKey({
    name: 'pagos_de_retenciones_beneficiario_fk',
    columns: [t.beneficiarioTerceroId, t.cuentaId],
    foreignColumns: [terceros.id, terceros.cuentaId],
  }),
  foreignKey({
    name: 'pagos_de_retenciones_movimiento_fk',
    columns: [t.movimientoId, t.empresaId],
    foreignColumns: [movimientos.id, movimientos.empresaId],
  }),
];

const indicesDePagoDeRetencion = (t: Columnas) => [
  index('pagos_de_retenciones_estado_idx').on(t.empresaId, t.estado, t.fecha),
  index('pagos_de_retenciones_beneficiario_idx').on(t.beneficiarioTerceroId),
  index('pagos_de_retenciones_descuento_idx')
    .on(t.descuentoId)
    .where(sql`${t.descuentoId} is not null`),
  uniqueIndex('pagos_de_retenciones_movimiento_unico')
    .on(t.movimientoId)
    .where(sql`${t.movimientoId} is not null`),
];

/** A quién y por qué medio salió. Un resultado nulo pasaría: lo que compara una columna anulable lleva `coalesce`. */
/** Un pago de embargo lleva su orden y su ubicación; uno de otra clase, nada. */
function reglasDelAlcance(t: Columnas) {
  return [
    check(
      'pagos_de_retenciones_alcance_completo',
      sql`num_nonnulls(${t.descuentoId}, ${t.localidadId}, ${t.grupoDePagoId}) in (0, 3)`,
    ),
    check('pagos_de_retenciones_de_embargo', sql`${t.deEmbargo} = (${t.descuentoId} is not null)`),
  ];
}

function reglasDeLaEntrega(t: Columnas) {
  return [
    check('pagos_de_retenciones_entrega_valida', sql`${t.entrega} in (${listaSql(ENTREGAS_VISTAS)})`),
    check('pagos_de_retenciones_receptor_largo', sql`char_length(trim(${t.receptor})) between 3 and 150`),
    check(
      'pagos_de_retenciones_cuenta_segun_la_entrega',
      sql`(${t.cuentaDeEntrega} is not null) = (${t.entrega} = 'a_una_cuenta')`,
    ),
  ];
}

/** El medio por el que salió. */
function reglasDelMedio(t: Columnas) {
  return [
    check('pagos_de_retenciones_forma_valida', sql`${t.forma} in (${listaSql(FORMAS_DE_PAGO_DE_RETENCION)})`),
    check('pagos_de_retenciones_movimiento', sql`(${t.movimientoId} is not null) = (${t.forma} = 'transferencia')`),
    check(
      'pagos_de_retenciones_sin_banco',
      sql`(${t.medioReal} is not null) = (${t.forma} = 'sin_banco')
        and (${t.pagador} is not null) = (${t.forma} = 'sin_banco')
        and (${t.referenciaDelMedio} is null or ${t.forma} = 'sin_banco')`,
    ),
    check('pagos_de_retenciones_monto_positivo', sql`${t.monto} > 0`),
  ];
}

/** El comprobante, la separación de funciones y la anulación. */
function reglasDelEstado(t: Columnas) {
  return [
    check('pagos_de_retenciones_comprobante', sql`(${t.comprobanteNumero} is null) = (${t.comprobanteFecha} is null)`),
    check('pagos_de_retenciones_separacion_valida', sql`${t.separacion} in (${listaSql(SEPARACIONES_DEL_PAGO)})`),
    check(
      'pagos_de_retenciones_motivo_de_separacion',
      sql`(${t.motivoDeSeparacion} is not null) = (${t.separacion} = 'excepcion')
        and coalesce(char_length(trim(${t.motivoDeSeparacion})) between 10 and 300, true)`,
    ),
    check(
      'pagos_de_retenciones_coincidencias_validas',
      sql`${t.coincidencias} <@ array[${listaSql(COINCIDENCIAS_AL_PAGAR)}]::text[]`,
    ),
    check('pagos_de_retenciones_estado_valido', sql`${t.estado} in (${listaSql(ESTADOS_DE_PAGO_DE_RETENCION)})`),
    check(
      'pagos_de_retenciones_anulacion_completa',
      sql`num_nonnulls(${t.fechaDeAnulacion}, ${t.motivoDeAnulacion}, ${t.anuladoPor}, ${t.anuladoEn})
        = case when ${t.estado} = 'anulado' then 4 else 0 end`,
    ),
    check('pagos_de_retenciones_fecha_de_anulacion', sql`${t.fechaDeAnulacion} >= ${t.fecha}`),
  ];
}

export const reglasDePagoDeRetencion = (t: Columnas) => [
  ...indicesDePagoDeRetencion(t),
  ...reglasDelAlcance(t),
  ...reglasDeLaEntrega(t),
  ...reglasDelMedio(t),
  ...reglasDelEstado(t),
];
