import { sql } from 'drizzle-orm';
import { check, foreignKey, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { CAUSAS_DE_BAJA, ESTADOS_DE_REGISTRO, TIPOS_DE_BAJA } from '../../dominio/tipos-de-salida.js';
import { animales } from './animales.tablas.js';
import { lotes } from './lotes.tablas.js';
import { ventas } from './ventas.tablas.js';

/** Las columnas de `bajas` que usan sus restricciones (la tabla se pasa a sí misma). */
type Columnas = Record<
  | 'empresaId'
  | 'animalId'
  | 'loteId'
  | 'cabezas'
  | 'categoria'
  | 'tipo'
  | 'ventaId'
  | 'causa'
  | 'detalleDeCausa'
  | 'pesoKg'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion'
  | 'observaciones',
  AnyPgColumn
>;

/** Todas las llaves compuestas llevan `empresa_id`: una baja nunca cruza de empresa. */
export const llavesDeBaja = (t: Columnas) => [
  foreignKey({
    name: 'bajas_animal_fk',
    columns: [t.animalId, t.empresaId],
    foreignColumns: [animales.id, animales.empresaId],
  }),
  foreignKey({
    name: 'bajas_lote_fk',
    columns: [t.loteId, t.empresaId],
    foreignColumns: [lotes.id, lotes.empresaId],
  }),
  foreignKey({
    name: 'bajas_venta_fk',
    columns: [t.ventaId, t.empresaId],
    foreignColumns: [ventas.id, ventas.empresaId],
  }),
];

const reglasDeIdentidad = (t: Columnas) => [
  check('bajas_animal_o_lote', sql`num_nonnulls(${t.animalId}, ${t.loteId}) = 1`),
  check('bajas_cabezas_positivas', sql`${t.cabezas} > 0`),
  check('bajas_animal_una_cabeza', sql`${t.animalId} is null or ${t.cabezas} = 1`),
  check('bajas_lote_con_categoria', sql`${t.loteId} is null or ${t.categoria} is not null`),
];

/** Formas, listas y coherencia entre columnas (§5.17). */
export const reglasDeBaja = (t: Columnas) => [
  ...reglasDeIdentidad(t),
  check('bajas_tipo_valido', sql`${t.tipo} in (${enSql(TIPOS_DE_BAJA)})`),
  check('bajas_causa_valida', sql`${t.causa} is null or ${t.causa} in (${enSql(CAUSAS_DE_BAJA)})`),
  check('bajas_estado_valido', sql`${t.estado} in (${enSql(ESTADOS_DE_REGISTRO)})`),
  check('bajas_venta_segun_tipo', sql`(${t.tipo} = 'venta') = (${t.ventaId} is not null)`),
  check('bajas_causa_solo_en_muerte', sql`(${t.tipo} = 'muerte') = (${t.causa} is not null)`),
  check(
    'bajas_detalle_obligatorio',
    sql`${t.detalleDeCausa} is not null or (${t.tipo} not in ('robo', 'extravio', 'donacion') and ${t.causa} is distinct from 'otra')`,
  ),
  check('bajas_detalle_largo', textoRecortado(t.detalleDeCausa, 300)),
  check('bajas_peso_positivo', sql`${t.pesoKg} is null or ${t.pesoKg} > 0`),
  check('bajas_observaciones_largo', textoRecortado(t.observaciones, 500)),
  check(
    'bajas_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is not null) = (${t.anuladoPor} is not null) and (${t.anuladoPor} is not null) = (${t.motivoDeAnulacion} is not null)`,
  ),
  check(
    'bajas_motivo_de_anulacion_rango',
    sql`${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 1 and 300`,
  ),
];
