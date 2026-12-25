import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import {
  DESTINOS_DE_LO_RETENIDO,
  FIRMEZAS,
  TIPOS_DE_RESOLUCION,
} from '../../dominio/embargos/datos-de-autorizacion.js';
import { listaSql } from './alcance-de-descuento.js';

type Columnas = Record<
  | 'tipo'
  | 'numero'
  | 'sinNumero'
  | 'fecha'
  | 'recibidaEl'
  | 'recibidaPor'
  | 'dejaDeRetenerDesde'
  | 'destinoDeLoRetenido'
  | 'firmeza'
  | 'montoAlcanzado'
  | 'notas'
  | 'anuladaEn'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

function reglasDelDocumento(t: Columnas) {
  return [
    check('resoluciones_tipo_valido', sql`${t.tipo} in (${listaSql(TIPOS_DE_RESOLUCION)})`),
    check('resoluciones_numero_o_sin_numero', sql`(${t.numero} is null) = ${t.sinNumero}`),
    check('resoluciones_numero_largo', sql`char_length(trim(${t.numero})) between 1 and 60`),
    check('resoluciones_fechas', sql`${t.fecha} <= ${t.recibidaEl}`),
    check('resoluciones_recibida_por_largo', sql`char_length(trim(${t.recibidaPor})) between 3 and 150`),
    check('resoluciones_notas_largas', sql`char_length(${t.notas}) <= 300`),
  ];
}

/** Lo que dice cada tipo de resolución. */
function reglasDeLoQueDice(t: Columnas) {
  return [
    check(
      'resoluciones_levantamiento_con_fecha',
      sql`(${t.tipo} = 'levantamiento') = (${t.dejaDeRetenerDesde} is not null)`,
    ),
    check(
      'resoluciones_destino_segun_el_tipo',
      sql`(${t.tipo} in ('levantamiento', 'sobre_lo_retenido')) = (${t.destinoDeLoRetenido} is not null)`,
    ),
    check('resoluciones_destino_valido', sql`${t.destinoDeLoRetenido} in (${listaSql(DESTINOS_DE_LO_RETENIDO)})`),
    check(
      'resoluciones_lo_retenido_no_se_repite',
      sql`${t.tipo} <> 'sobre_lo_retenido' or ${t.destinoDeLoRetenido} <> 'no_lo_dice'`,
    ),
    check(
      'resoluciones_monto_alcanzado',
      sql`${t.montoAlcanzado} is null or (${t.montoAlcanzado} > 0 and ${t.tipo} = 'no_pagar')`,
    ),
  ];
}

/** La firmeza: obligatoria en un levantamiento, permitida en «qué hacer con lo retenido». */
const reglasDeFirmeza = (t: Columnas) => [
  check('resoluciones_firmeza_valida', sql`${t.firmeza} in (${listaSql(FIRMEZAS)})`),
  check(
    'resoluciones_firmeza_segun_el_tipo',
    sql`case when ${t.tipo} = 'levantamiento' then ${t.firmeza} is not null
        when ${t.tipo} = 'sobre_lo_retenido' then true else ${t.firmeza} is null end`,
  ),
];

export const reglasDeResolucion = (t: Columnas) => [
  ...reglasDelDocumento(t),
  ...reglasDeLoQueDice(t),
  ...reglasDeFirmeza(t),
  check('resoluciones_anulacion_completa', sql`(${t.anuladaEn} is null) = (${t.motivoDeAnulacion} is null)`),
  check('resoluciones_motivo_largo', sql`char_length(trim(${t.motivoDeAnulacion})) between 10 and 300`),
];
