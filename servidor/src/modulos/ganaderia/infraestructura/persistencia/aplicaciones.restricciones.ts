import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn, type ExtraConfigColumn } from 'drizzle-orm/pg-core';
import { politicaPorPadreConAlcance } from '../../../core/base-datos/alcance.js';
import { politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { ESTADOS_DE_APLICACION, VIAS_DE_APLICACION } from '../../dominio/aplicacion-sanitaria.js';
import { UNIDADES_DE_DOSIS } from '../../dominio/producto-sanitario.js';
import { animales } from './animales.tablas.js';
import { jornadas } from './jornadas.tablas.js';
import { lotes } from './lotes.tablas.js';
import { productosSanitarios } from './productos-sanitarios.tablas.js';

/** Las columnas de `aplicaciones` que usan sus restricciones (la tabla se pasa a sí misma). */
type Columnas = Record<
  | 'empresaId'
  | 'animalId'
  | 'loteId'
  | 'cabezas'
  | 'productoId'
  | 'motivo'
  | 'dosis'
  | 'unidadDeDosis'
  | 'via'
  | 'aplicadoPor'
  | 'retiroDeLecheHasta'
  | 'retiroDeCarneHasta'
  | 'diasDeRetiroDeHuevos'
  | 'retiroDeHuevosHasta'
  | 'jornadaId'
  | 'claveDeCaptura'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
> & { fecha: ExtraConfigColumn };

/**
 * Llaves compuestas con `empresa_id` y seguridad por empresa y por la finca del animal (política de padre). La llave al
 * animal no borra en cascada: un animal con aplicaciones tiene historia y se da de baja, no se elimina.
 */
export const llavesYSeguridadDeAplicacion = (t: Columnas) => [
  foreignKey({
    name: 'aplicaciones_animal_fk',
    columns: [t.animalId, t.empresaId],
    foreignColumns: [animales.id, animales.empresaId],
  }),
  foreignKey({
    name: 'aplicaciones_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  foreignKey({
    name: 'aplicaciones_producto_fk',
    columns: [t.productoId, t.empresaId],
    foreignColumns: [productosSanitarios.id, productosSanitarios.empresaId],
  }),
  foreignKey({
    name: 'aplicaciones_jornada_fk',
    columns: [t.jornadaId, t.empresaId],
    foreignColumns: [jornadas.id, jornadas.empresaId],
  }),
  ...seguridadDeAplicacion(),
];

/** Por empresa y por la finca del animal o del lote (una de las dos columnas va vacía). */
const seguridadDeAplicacion = () => [
  politicaPorEmpresa(),
  politicaPorPadreConAlcance({
    padre: 'ganaderia.animales',
    hija: 'aplicaciones',
    columna: 'animal_id',
    opcional: true,
  }),
  politicaPorPadreConAlcance({ padre: 'ganaderia.lotes', hija: 'aplicaciones', columna: 'lote_id', opcional: true }),
];

/** Índices (§5.13): historia del animal, lista «En retiro» de carne y de leche, producto, jornada y clave de captura. */
export const indicesDeAplicacion = (t: Columnas) => [
  index('aplicaciones_animal_idx').on(t.animalId, t.fecha.desc()),
  index('aplicaciones_retiro_de_carne_idx')
    .on(t.empresaId, t.retiroDeCarneHasta)
    .where(sql`${t.retiroDeCarneHasta} is not null and ${t.estado} = 'vigente'`),
  index('aplicaciones_retiro_de_leche_idx')
    .on(t.empresaId, t.retiroDeLecheHasta)
    .where(sql`${t.retiroDeLecheHasta} is not null and ${t.estado} = 'vigente'`),
  index('aplicaciones_retiro_de_huevos_idx')
    .on(t.loteId, t.fecha)
    .where(sql`${t.retiroDeHuevosHasta} is not null and ${t.estado} = 'vigente'`),
  index('aplicaciones_producto_idx').on(t.productoId),
  index('aplicaciones_lote_idx')
    .on(t.loteId, t.fecha.desc())
    .where(sql`${t.loteId} is not null`),
  index('aplicaciones_jornada_idx')
    .on(t.jornadaId)
    .where(sql`${t.jornadaId} is not null`),
  uniqueIndex('aplicaciones_clave_de_captura_unica')
    .on(t.empresaId, t.claveDeCaptura)
    .where(sql`${t.claveDeCaptura} is not null`),
];

/** Formas, listas y largos de lo que escribe quien aplica (§5.13). */
const reglasDeLoAplicado = (t: Columnas) => [
  check('aplicaciones_via_valida', sql`${t.via} is null or ${t.via} in (${enSql(VIAS_DE_APLICACION)})`),
  check(
    'aplicaciones_unidad_de_dosis_valida',
    sql`${t.unidadDeDosis} is null or ${t.unidadDeDosis} in (${enSql(UNIDADES_DE_DOSIS)})`,
  ),
  check('aplicaciones_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_APLICACION)})`),
  check('aplicaciones_dosis_con_unidad', sql`(${t.dosis} is null) = (${t.unidadDeDosis} is null)`),
  check('aplicaciones_dosis_positiva', sql`${t.dosis} is null or ${t.dosis} > 0`),
  check('aplicaciones_motivo_largo', textoRecortado(t.motivo, 200)),
  check('aplicaciones_aplicado_por_largo', textoRecortado(t.aplicadoPor, 120)),
];

/** A un animal o a cabezas de un lote, nunca a los dos. */
const reglasDelDestino = (t: Columnas) => [
  check('aplicaciones_animal_o_lote', sql`num_nonnulls(${t.animalId}, ${t.loteId}) = 1`),
  check('aplicaciones_cabezas_del_lote', sql`(${t.loteId} is null) = (${t.cabezas} is null)`),
  check('aplicaciones_cabezas_positivas', sql`${t.cabezas} is null or ${t.cabezas} > 0`),
];

/** Los retiros no empiezan antes de la aplicación y la anulación se escribe completa (§5.13). */
const reglasDeRetiroYAnulacion = (t: Columnas) => [
  check(
    'aplicaciones_retiro_de_leche_desde_la_fecha',
    sql`${t.retiroDeLecheHasta} is null or ${t.retiroDeLecheHasta} >= ${t.fecha}`,
  ),
  check(
    'aplicaciones_retiro_de_carne_desde_la_fecha',
    sql`${t.retiroDeCarneHasta} is null or ${t.retiroDeCarneHasta} >= ${t.fecha}`,
  ),
  check(
    'aplicaciones_anulacion_completa',
    sql`(${t.estado} = 'anulada') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'aplicaciones_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];

/** Los días de huevo solo van en un lote, y la fecha sale de ellos: con 0 días no hay fecha. */
const reglasDelRetiroDeHuevos = (t: Columnas) => [
  check(
    'aplicaciones_retiro_de_huevos_solo_en_lote',
    sql`${t.diasDeRetiroDeHuevos} is null or (${t.loteId} is not null and ${t.diasDeRetiroDeHuevos} between 0 and 365)`,
  ),
  check(
    'aplicaciones_retiro_de_huevos_segun_dias',
    sql`${t.retiroDeHuevosHasta} is not distinct from case when ${t.diasDeRetiroDeHuevos} > 0 then ${t.fecha} + ${t.diasDeRetiroDeHuevos} end`,
  ),
];

/** Formas, listas y coherencia entre columnas (§5.13). */
export const reglasDeAplicacion = (t: Columnas) => [
  ...reglasDeLoAplicado(t),
  ...reglasDelDestino(t),
  ...reglasDeRetiroYAnulacion(t),
  ...reglasDelRetiroDeHuevos(t),
];
