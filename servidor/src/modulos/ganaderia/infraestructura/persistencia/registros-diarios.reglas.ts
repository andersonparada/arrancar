import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { ESTADOS_DE_REGISTRO } from '../../dominio/tipos-de-salida.js';

type Columnas = Record<
  | 'huevosBuenos'
  | 'huevosSucios'
  | 'huevosRotos'
  | 'alimentoKg'
  | 'observaciones'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

const huevosEnRango = (columna: AnyPgColumn) => sql`${columna} is null or ${columna} between 0 and 1000000`;

export const reglasDeRegistroDiario = (t: Columnas) => [
  check('registros_diarios_huevos_buenos', huevosEnRango(t.huevosBuenos)),
  check('registros_diarios_huevos_sucios', huevosEnRango(t.huevosSucios)),
  check('registros_diarios_huevos_rotos', huevosEnRango(t.huevosRotos)),
  check('registros_diarios_alimento_positivo', sql`${t.alimentoKg} is null or ${t.alimentoKg} > 0`),
  check('registros_diarios_observaciones_largo', textoRecortado(t.observaciones, 300)),
  check(
    'registros_diarios_con_algun_dato',
    sql`num_nonnulls(${t.huevosBuenos}, ${t.huevosSucios}, ${t.huevosRotos}, ${t.alimentoKg}, ${t.observaciones}) >= 1`,
  ),
  check('registros_diarios_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_REGISTRO)})`),
  check(
    'registros_diarios_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'registros_diarios_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];
