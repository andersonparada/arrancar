import { sql } from 'drizzle-orm';
import { check, date, numeric, smallint, text, unique } from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import { politicasDeSoloAgregarPorSoporte } from '../../../core/base-datos/politicas-de-soporte.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../../dominio/salario-minimo.js';
import { columnasDeVigencia, esquemaPlanilla } from './esquema-planilla.tablas.js';

const ACTIVIDADES = sql.raw(ACTIVIDADES_DE_SALARIO_MINIMO.map((actividad) => `'${actividad}'`).join(', '));

/** Salario mínimo diario y mensual por actividad y circunscripción, tal como lo publica el acuerdo gubernativo. */
export const salariosMinimos = esquemaPlanilla.table(
  'salarios_minimos',
  {
    id: idPrimario(),
    actividad: text().notNull(),
    circunscripcion: smallint().notNull(),
    vigenteDesde: date({ mode: 'string' }).notNull(),
    diario: numeric({ precision: 14, scale: 2 }).notNull(),
    mensual: numeric({ precision: 14, scale: 2 }).notNull(),
    ...columnasDeVigencia,
  },
  (t) => [
    unique('salarios_minimos_vigencia_unica').on(t.actividad, t.circunscripcion, t.vigenteDesde, t.version),
    check('salarios_minimos_actividad_valida', sql`${t.actividad} in (${ACTIVIDADES})`),
    check('salarios_minimos_circunscripcion_valida', sql`${t.circunscripcion} in (1, 2)`),
    check('salarios_minimos_version_valida', sql`${t.version} >= 1`),
    check('salarios_minimos_montos_validos', sql`${t.diario} > 0 and ${t.mensual} > 0`),
    check('salarios_minimos_fuente_valida', sql`char_length(${t.fuente}) between 1 and 300`),
    ...politicasDeSoloAgregarPorSoporte(),
  ],
);
