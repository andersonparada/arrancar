import { sql } from 'drizzle-orm';
import { check, date, numeric, smallint, text, unique } from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import { politicasDeSoloAgregarPorSoporte } from '../../../core/base-datos/politicas-de-soporte.js';
import { columnasDeVigencia, esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Qué paga el patrono cuando suspende a un trabajador sin IGSS (CT art. 67): por antigüedad mínima, los meses cubiertos
 * y el porcentaje del salario (`docs/modulos/diseno-planilla.md` §5.3b).
 */
export const escalaDeSuspensionSinIgss = esquemaPlanilla.table(
  'escala_de_suspension_sin_igss',
  {
    id: idPrimario(),
    antiguedadMinimaMeses: smallint().notNull(),
    mesesCubiertos: smallint().notNull(),
    comparacion: text({ enum: ['mayor', 'mayor_o_igual'] })
      .notNull()
      .default('mayor_o_igual'),
    porcentaje: numeric({ precision: 7, scale: 4 }).notNull(),
    vigenteDesde: date({ mode: 'string' }).notNull(),
    ...columnasDeVigencia,
  },
  (t) => [
    unique('escala_de_suspension_vigencia_unica').on(t.antiguedadMinimaMeses, t.vigenteDesde, t.version),
    check('escala_de_suspension_antiguedad_valida', sql`${t.antiguedadMinimaMeses} >= 0`),
    check('escala_de_suspension_comparacion_valida', sql`${t.comparacion} in ('mayor', 'mayor_o_igual')`),
    check('escala_de_suspension_meses_validos', sql`${t.mesesCubiertos} > 0`),
    check('escala_de_suspension_porcentaje_valido', sql`${t.porcentaje} > 0 and ${t.porcentaje} <= 100`),
    check('escala_de_suspension_version_valida', sql`${t.version} >= 1`),
    check('escala_de_suspension_fuente_valida', sql`char_length(${t.fuente}) between 1 and 300`),
    ...politicasDeSoloAgregarPorSoporte(),
  ],
);
