import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { ESTADOS_DE_CONTEO } from '../../dominio/conteo.js';

type ColumnasDeConteo = Record<
  | 'numero'
  | 'estado'
  | 'cerradoEn'
  | 'cerradoPor'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'participantes'
  | 'observaciones',
  AnyPgColumn
>;

type ColumnasDeLinea = Record<
  'existenciaTeorica' | 'existenciaAlCerrar' | 'contado' | 'contadoEn' | 'contadoPor' | 'observacion',
  AnyPgColumn
>;

const enSql = (valores: readonly string[]) => sql.raw(valores.map((valor) => `'${valor}'`).join(', '));

const largo = (columna: AnyPgColumn, maximo: number) =>
  sql`${columna} is null or char_length(btrim(${columna})) between 1 and ${sql.raw(String(maximo))}`;

/** Los checks de §5.18 del conteo: estado, quién lo cerró o anuló y los textos. */
export function reglasDeConteo(t: ColumnasDeConteo) {
  return [
    check('conteos_numero_positivo', sql`${t.numero} > 0`),
    check('conteos_estado', sql`${t.estado} in (${enSql(ESTADOS_DE_CONTEO)})`),
    check(
      'conteos_cierre_completo',
      sql`(${t.estado} = 'cerrado') = (${t.cerradoEn} is not null and ${t.cerradoPor} is not null)`,
    ),
    check(
      'conteos_anulacion_completa',
      sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null and ${t.anuladoPor} is not null and ${t.motivoDeAnulacion} is not null)`,
    ),
    check('conteos_motivo_de_anulacion_largo', sql`${largo(t.motivoDeAnulacion, 300)}`),
    check('conteos_participantes_largo', sql`${largo(t.participantes, 500)}`),
    check('conteos_observaciones_largo', sql`${largo(t.observaciones, 500)}`),
  ];
}

/** Los checks de §5.18 de cada línea: cantidades no negativas y quién contó y cuándo, siempre juntos. */
export function reglasDeLineaDeConteo(t: ColumnasDeLinea) {
  return [
    check('lineas_de_conteo_teorica', sql`${t.existenciaTeorica} >= 0`),
    check('lineas_de_conteo_al_cerrar', sql`${t.existenciaAlCerrar} is null or ${t.existenciaAlCerrar} >= 0`),
    check('lineas_de_conteo_contado', sql`${t.contado} is null or ${t.contado} >= 0`),
    check(
      'lineas_de_conteo_contado_completo',
      sql`(${t.contado} is not null) = (${t.contadoEn} is not null and ${t.contadoPor} is not null)`,
    ),
    check('lineas_de_conteo_observacion_largo', sql`${largo(t.observacion, 300)}`),
  ];
}
