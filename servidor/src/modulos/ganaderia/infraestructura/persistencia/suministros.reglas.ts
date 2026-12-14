import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { ESTADOS_DE_SUMINISTRO } from '../../dominio/suministro.js';

type Columnas = Record<
  'cantidad' | 'kilos' | 'observaciones' | 'estado' | 'anuladoEn' | 'anuladoPor' | 'motivoDeAnulacion',
  AnyPgColumn
>;

/** Cantidad y kilos positivos, textos con su largo, estado válido y la anulación escrita completa (§5.13). */
export const reglasDeSuministro = (t: Columnas) => [
  check('suministros_cantidad_positiva', sql`${t.cantidad} > 0`),
  check('suministros_kilos_positivos', sql`${t.kilos} is null or ${t.kilos} > 0`),
  check('suministros_observaciones_largo', textoRecortado(t.observaciones, 300)),
  check('suministros_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_SUMINISTRO)})`),
  check(
    'suministros_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'suministros_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];
