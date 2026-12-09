import { sql } from 'drizzle-orm';
import { boolean, check, date, text, unique } from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import { politicasDeSoloAgregarPorSoporte } from '../../../core/base-datos/politicas-de-soporte.js';
import { columnasDeVigencia, esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Lo que una ley agregue (`agrega`) o quite (`quita`) al calendario de asuetos del Código de Trabajo que ya calcula el
 * core (`docs/modulos/diseno-planilla.md` §5.3c). Sin semilla: lo de 2026 lo da el core.
 */
export const asuetosLaborales = esquemaPlanilla.table(
  'asuetos_laborales',
  {
    id: idPrimario(),
    fecha: date({ mode: 'string' }).notNull(),
    efecto: text({ enum: ['agrega', 'quita'] }).notNull(),
    nombre: text().notNull(),
    medioDia: boolean().notNull().default(false),
    aplicaA: text({ enum: ['todos', 'madres'] })
      .notNull()
      .default('todos'),
    ...columnasDeVigencia,
  },
  (t) => [
    unique('asuetos_laborales_version_unica').on(t.fecha, t.version),
    check('asuetos_laborales_efecto_valido', sql`${t.efecto} in ('agrega', 'quita')`),
    check('asuetos_laborales_aplica_a_valido', sql`${t.aplicaA} in ('todos', 'madres')`),
    check('asuetos_laborales_nombre_valido', sql`char_length(${t.nombre}) between 1 and 80`),
    check('asuetos_laborales_version_valida', sql`${t.version} >= 1`),
    check('asuetos_laborales_fuente_valida', sql`char_length(${t.fuente}) between 1 and 300`),
    ...politicasDeSoloAgregarPorSoporte(),
  ],
);
