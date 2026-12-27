import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { PARES_DE_ESPECIE_Y_CATEGORIA_DE_CONTEO } from '../../dominio/categorias.js';
import { ALCANCES_DE_CONTEO, ESTADOS_DE_CONTEO } from '../../dominio/conteo.js';
import { PROPIEDADES } from '../../dominio/datos-del-animal.js';
import { ESPECIES } from '../../dominio/especies.js';

type ColumnasDelConteo = Record<
  | 'alcance'
  | 'estado'
  | 'responsable'
  | 'observaciones'
  | 'cerradoEn'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

type ColumnasDeLaLinea = Record<
  'especie' | 'categoria' | 'propiedad' | 'cabezasContadas' | 'cabezasEnSistema',
  AnyPgColumn
>;

const paresDeCategoria = () =>
  sql.raw(
    PARES_DE_ESPECIE_Y_CATEGORIA_DE_CONTEO.map(([especie, categoria]) => `('${especie}', '${categoria}')`).join(', '),
  );

/** Estado, textos, cierre y anulación completa de un conteo (§5.22). */
export const reglasDelConteo = (t: ColumnasDelConteo) => [
  check('conteos_alcance_valido', sql`${t.alcance} in (${enSql(ALCANCES_DE_CONTEO)})`),
  check('conteos_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_CONTEO)})`),
  check(
    'conteos_responsable_largo',
    sql`char_length(${t.responsable}) between 1 and 120 and ${t.responsable} = btrim(${t.responsable})`,
  ),
  check('conteos_observaciones_largo', textoRecortado(t.observaciones, 500)),
  check(
    'conteos_cierre_con_estado',
    sql`(${t.estado} <> 'cerrado' or ${t.cerradoEn} is not null) and (${t.estado} <> 'abierto' or ${t.cerradoEn} is null)`,
  ),
  check(
    'conteos_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'conteos_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

/** Especie, par especie-categoría, propiedad, cabezas y la foto del sistema de una línea de conteo (§5.22). */
export const reglasDeLaLinea = (t: ColumnasDeLaLinea) => [
  check('lineas_de_conteo_especie_valida', sql`${t.especie} in (${enSql(ESPECIES)})`),
  check('lineas_de_conteo_categoria_de_la_especie', sql`(${t.especie}, ${t.categoria}) in (${paresDeCategoria()})`),
  check('lineas_de_conteo_propiedad_valida', sql`${t.propiedad} in (${enSql(PROPIEDADES)})`),
  check('lineas_de_conteo_cabezas_contadas', sql`${t.cabezasContadas} >= 0`),
  check('lineas_de_conteo_cabezas_en_sistema', sql`${t.cabezasEnSistema} is null or ${t.cabezasEnSistema} >= 0`),
];
