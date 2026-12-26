import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  ALCANCES_DE_LO_RETENIDO,
  ATRASOS_DEL_OFICIO,
  CONTENIDOS_DEL_OFICIO,
  ENTREGAS_ORDENADAS,
  INICIOS_SEGUN_EL_OFICIO,
  ORIGENES_DE_LA_HORA,
} from '../../dominio/embargos/datos-de-orden.js';
import { listaSql } from './alcance-de-descuento.js';

type Columnas = Record<
  | 'oficioNumero'
  | 'oficioSinNumero'
  | 'oficioFecha'
  | 'recibidaPor'
  | 'recibidaALas'
  | 'origenDeLaHora'
  | 'entregaOrdenada'
  | 'receptorOrdenado'
  | 'cuentaDeEntrega'
  | 'queTraeElOficio'
  | 'inicioSegunElOficio'
  | 'rigeDesde'
  | 'traeAtrasos'
  | 'montoDeAtrasos'
  | 'alcanzaLoRetenido'
  | 'porCompletar'
  | 'descuentoId'
  | 'ordenOriginalId',
  AnyPgColumn
>;

/** El oficio, quién lo recibió y la hora, que solo es prueba. */
function reglasDelOficio(t: Columnas) {
  return [
    check('ordenes_de_embargo_numero_largo', sql`char_length(trim(${t.oficioNumero})) between 1 and 60`),
    check('ordenes_de_embargo_sin_numero', sql`not ${t.oficioSinNumero} or ${t.oficioNumero} is null`),
    check('ordenes_de_embargo_recibida_por_largo', sql`char_length(trim(${t.recibidaPor})) between 3 and 150`),
    check('ordenes_de_embargo_origen_valido', sql`${t.origenDeLaHora} in (${listaSql(ORIGENES_DE_LA_HORA)})`),
    check('ordenes_de_embargo_hora_con_origen', sql`(${t.recibidaALas} is null) = (${t.origenDeLaHora} is null)`),
  ];
}

/** A quién manda entregar el oficio. */
function reglasDeLaEntrega(t: Columnas) {
  return [
    check('ordenes_de_embargo_entrega_valida', sql`${t.entregaOrdenada} in (${listaSql(ENTREGAS_ORDENADAS)})`),
    check('ordenes_de_embargo_receptor_largo', sql`char_length(trim(${t.receptorOrdenado})) between 3 and 150`),
    check('ordenes_de_embargo_cuenta_larga', sql`char_length(trim(${t.cuentaDeEntrega})) between 3 and 60`),
    check(
      'ordenes_de_embargo_cuenta_segun_la_entrega',
      sql`(${t.cuentaDeEntrega} is not null) = coalesce(${t.entregaOrdenada} = 'a_una_cuenta', false)`,
    ),
  ];
}

/** Lo que el oficio de alimentos dice de cuándo rige y de los atrasos. */
function reglasDeLosAlimentos(t: Columnas) {
  return [
    check('ordenes_de_embargo_contenido_valido', sql`${t.queTraeElOficio} in (${listaSql(CONTENIDOS_DEL_OFICIO)})`),
    check('ordenes_de_embargo_inicio_valido', sql`${t.inicioSegunElOficio} in (${listaSql(INICIOS_SEGUN_EL_OFICIO)})`),
    check(
      'ordenes_de_embargo_rige_desde',
      sql`(${t.rigeDesde} is not null) = coalesce(${t.inicioSegunElOficio} = 'fecha', false)`,
    ),
    check('ordenes_de_embargo_atrasos_validos', sql`${t.traeAtrasos} in (${listaSql(ATRASOS_DEL_OFICIO)})`),
    check(
      'ordenes_de_embargo_monto_de_atrasos',
      sql`${t.montoDeAtrasos} is null or (${t.montoDeAtrasos} > 0 and coalesce(${t.traeAtrasos} = 'si', false))`,
    ),
    check('ordenes_de_embargo_alcance_valido', sql`${t.alcanzaLoRetenido} in (${listaSql(ALCANCES_DE_LO_RETENIDO)})`),
  ];
}

/** Lo obligatorio, salvo en las órdenes anteriores a este paso (`por_completar`), que no se pagan. */
export const reglasDeOrden = (t: Columnas) => [
  ...reglasDelOficio(t),
  ...reglasDeLaEntrega(t),
  ...reglasDeLosAlimentos(t),
  check('ordenes_de_embargo_original_es_otra', sql`${t.ordenOriginalId} <> ${t.descuentoId}`),
  check(
    'ordenes_de_embargo_completa',
    sql`${t.porCompletar} or ((${t.oficioNumero} is not null or ${t.oficioSinNumero}) and ${t.oficioFecha} is not null
      and ${t.recibidaPor} is not null and ${t.entregaOrdenada} is not null
      and (${t.entregaOrdenada} = 'no_lo_dice' or ${t.receptorOrdenado} is not null))`,
  ),
  check(
    'ordenes_de_embargo_sin_receptor_si_no_lo_dice',
    sql`not coalesce(${t.entregaOrdenada} = 'no_lo_dice', false) or ${t.receptorOrdenado} is null`,
  ),
];
