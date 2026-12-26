import { sql } from 'drizzle-orm';
import { check, foreignKey, index, uniqueIndex, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import * as datos from '../../dominio/horarios-cortos/horario-corto.js';
import { cuadrillas } from './cuadrillas.tablas.js';

type Columnas = Record<
  | 'empresaId'
  | 'cuadrillaId'
  | 'diaDeLaSemana'
  | 'modo'
  | 'horas'
  | 'vigenteDesde'
  | 'motivo'
  | 'estado'
  | 'anuladoEn'
  | 'anuladoPor'
  | 'motivoDeAnulacion',
  AnyPgColumn
>;

const llavesEIndices = (t: Columnas) => [
  foreignKey({
    name: 'horarios_cortos_cuadrilla_fk',
    columns: [t.cuadrillaId, t.empresaId],
    foreignColumns: [cuadrillas.id, cuadrillas.empresaId],
  }),
  uniqueIndex('horarios_cortos_unico')
    .on(
      t.empresaId,
      sql`coalesce(${t.cuadrillaId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      t.diaDeLaSemana,
      t.vigenteDesde,
    )
    .where(sql`${t.estado} = 'vigente'`),
  index('horarios_cortos_cuadrilla_idx')
    .on(t.cuadrillaId, t.empresaId)
    .where(sql`${t.cuadrillaId} is not null`),
];

const reglasDelHorario = (t: Columnas) => [
  check('horarios_cortos_modo_valido', sql`${t.modo} in (${enSql(datos.MODOS_DE_HORARIO)})`),
  check('horarios_cortos_dia_valido', sql`${t.diaDeLaSemana} between 1 and 7`),
  check('horarios_cortos_horas_del_corto', sql`(${t.modo} = 'corto') = (${t.horas} is not null)`),
  check('horarios_cortos_horas_validas', sql`${t.horas} > 0 and ${t.horas} < 8`),
  check('horarios_cortos_como_la_empresa', sql`${t.modo} <> 'como_la_empresa' or ${t.cuadrillaId} is not null`),
];

export const reglasDeHorarioCorto = (t: Columnas) => [
  ...llavesEIndices(t),
  ...reglasDelHorario(t),
  check('horarios_cortos_motivo_valido', textoRecortado(t.motivo, 300)),
  check('horarios_cortos_motivo_largo', sql`char_length(${t.motivo}) >= 10`),
  check('horarios_cortos_estado_valido', sql`${t.estado} in (${enSql(datos.ESTADOS_DE_HORARIO)})`),
  check(
    'horarios_cortos_anulacion_completa',
    sql`(${t.estado} = 'anulado') = (${t.anuladoEn} is not null) and (${t.anuladoEn} is null) = (${t.anuladoPor} is null) and (${t.anuladoEn} is null) = (${t.motivoDeAnulacion} is null) and (${t.motivoDeAnulacion} is null or char_length(${t.motivoDeAnulacion}) between 10 and 300)`,
  ),
];
