import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { CAUSAS_DE_AJUSTE, ESTADOS_DE_AJUSTE, ORIGENES_DE_AJUSTE } from '../../dominio/ajuste.js';

type ColumnasDeAjuste = Record<
  | 'numero'
  | 'origen'
  | 'conteoId'
  | 'estado'
  | 'aprobadoEn'
  | 'aprobadoPor'
  | 'rechazadoEn'
  | 'rechazadoPor'
  | 'motivoDeRechazo'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'observaciones',
  AnyPgColumn
>;

type ColumnasDeLinea = Record<
  | 'orden'
  | 'cantidad'
  | 'conSoporte'
  | 'soporteCompletadoEl'
  | 'causa'
  | 'movimientoDeOrigenId'
  | 'soporteNumero'
  | 'soporteArchivoId'
  | 'costoTotal'
  | 'observacion',
  AnyPgColumn
>;

export const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

export const largo = (columna: AnyPgColumn, maximo: number) =>
  sql`${columna} is null or char_length(btrim(${columna})) between 1 and ${sql.raw(String(maximo))}`;

/** De dónde viene: el conteo lleva su conteo y el de una venta anulada nunca queda por aprobar (S-01). */
const reglasDelOrigenDeAjuste = (t: ColumnasDeAjuste) => [
  check('ajustes_origen', sql`${t.origen} in (${enSql(ORIGENES_DE_AJUSTE)})`),
  check('ajustes_conteo_segun_origen', sql`(${t.origen} = 'conteo') = (${t.conteoId} is not null)`),
  check(
    'ajustes_venta_anulada_aprobado',
    sql`${t.origen} <> 'venta_anulada' or ${t.estado} in ('aprobado', 'anulado')`,
  ),
];

/** Los checks de §5.17 del ajuste: estado, quién lo aprobó, rechazó o anuló, y los textos. */
export function reglasDeAjuste(t: ColumnasDeAjuste) {
  return [
    check('ajustes_numero_positivo', sql`${t.numero} > 0`),
    ...reglasDelOrigenDeAjuste(t),
    check('ajustes_estado', sql`${t.estado} in (${enSql(ESTADOS_DE_AJUSTE)})`),
    check(
      'ajustes_aprobacion_completa',
      sql`(${t.estado} in ('aprobado', 'anulado')) = (${t.aprobadoEn} is not null and ${t.aprobadoPor} is not null)`,
    ),
    check(
      'ajustes_rechazo_completo',
      sql`(${t.estado} = 'rechazado') = (${t.rechazadoEn} is not null and ${t.rechazadoPor} is not null and ${t.motivoDeRechazo} is not null)`,
    ),
    check(
      'ajustes_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)`,
    ),
    check('ajustes_motivo_de_rechazo_largo', sql`${largo(t.motivoDeRechazo, 300)}`),
    check('ajustes_motivo_de_anulacion_largo', sql`${largo(t.motivoDeAnulacion, 300)}`),
    check('ajustes_observaciones_largo', sql`${largo(t.observaciones, 500)}`),
  ];
}

/** Los checks de §5.17 de cada línea: el signo de la cantidad según la causa y la salida que corrige un error de registro. */
export function reglasDeLineaDeAjuste(t: ColumnasDeLinea) {
  return [
    check('lineas_de_ajuste_orden', sql`${t.orden} > 0`),
    check('lineas_de_ajuste_cantidad', sql`${t.cantidad} <> 0`),
    check('lineas_de_ajuste_causa', sql`${t.causa} in (${enSql(CAUSAS_DE_AJUSTE)})`),
    check(
      'lineas_de_ajuste_signo_segun_causa',
      sql`(${t.cantidad} > 0) = (${t.causa} in ('sobrante', 'error_de_registro'))`,
    ),
    check(
      'lineas_de_ajuste_origen_segun_causa',
      sql`(${t.causa} = 'error_de_registro') = (${t.movimientoDeOrigenId} is not null)`,
    ),
    check('lineas_de_ajuste_soporte_solo_faltante', sql`${t.conSoporte} is null or ${t.cantidad} < 0`),
    check('lineas_de_ajuste_soporte_completado', sql`${t.soporteCompletadoEl} is null or ${t.conSoporte} is true`),
    check('lineas_de_ajuste_costo', sql`${t.costoTotal} is null or ${t.costoTotal} >= 0`),
    check('lineas_de_ajuste_soporte_largo', sql`${largo(t.soporteNumero, 60)}`),
    check('lineas_de_ajuste_observacion_largo', sql`${largo(t.observacion, 300)}`),
  ];
}
