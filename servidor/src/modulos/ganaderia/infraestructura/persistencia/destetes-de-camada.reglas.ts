import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql } from '../../../core/base-datos/restricciones.js';
import { MAXIMO_DESTETADOS, SIN_DESTETADOS } from '../../dominio/destete-de-camada.js';
import { ESTADOS_DE_REGISTRO } from '../../dominio/tipos-de-salida.js';

type Columnas = Record<
  | 'cabezas'
  | 'pesoTotalKg'
  | 'sinDestetados'
  | 'loteDeOrigenId'
  | 'loteDeDestinoId'
  | 'parId'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

const soloConCabezas = (t: Columnas, columna: AnyPgColumn) => sql`(${t.cabezas} = 0) = (${columna} is null)`;

const reglasDeAnulacion = (t: Columnas) => [
  check('destetes_de_camada_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_REGISTRO)})`),
  check(
    'destetes_de_camada_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'destetes_de_camada_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

export const reglasDeDesteteDeCamada = (t: Columnas) => [
  check('destetes_de_camada_cabezas_rango', sql`${t.cabezas} between 0 and ${sql.raw(String(MAXIMO_DESTETADOS))}`),
  check('destetes_de_camada_peso', sql`${t.pesoTotalKg} is null or (${t.pesoTotalKg} > 0 and ${t.cabezas} > 0)`),
  check('destetes_de_camada_lote_de_origen', soloConCabezas(t, t.loteDeOrigenId)),
  check('destetes_de_camada_lote_de_destino', soloConCabezas(t, t.loteDeDestinoId)),
  check('destetes_de_camada_par', soloConCabezas(t, t.parId)),
  check(
    'destetes_de_camada_sin_destetados',
    sql`(${t.cabezas} = 0) = (${t.sinDestetados} is not null) and (${t.sinDestetados} is null or ${t.sinDestetados} in (${enSql(SIN_DESTETADOS)}))`,
  ),
  ...reglasDeAnulacion(t),
];
