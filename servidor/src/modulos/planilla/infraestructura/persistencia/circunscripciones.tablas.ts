import { sql } from 'drizzle-orm';
import { char, check, date, smallint, unique } from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import { politicasDeSoloAgregarPorSoporte } from '../../../core/base-datos/politicas-de-soporte.js';
import { departamentos } from '../../../core/geografia/infraestructura/persistencia/geografia.tablas.js';
import { columnasDeVigencia, esquemaPlanilla } from './esquema-planilla.tablas.js';

/** A qué circunscripción económica (1 o 2) pertenece cada departamento, con su vigencia. */
export const circunscripciones = esquemaPlanilla.table(
  'circunscripciones',
  {
    id: idPrimario(),
    departamentoCodigo: char({ length: 2 })
      .notNull()
      .references(() => departamentos.codigo, { onDelete: 'restrict' }),
    circunscripcion: smallint().notNull(),
    vigenteDesde: date({ mode: 'string' }).notNull(),
    ...columnasDeVigencia,
  },
  (t) => [
    unique('circunscripciones_vigencia_unica').on(t.departamentoCodigo, t.vigenteDesde, t.version),
    check('circunscripciones_circunscripcion_valida', sql`${t.circunscripcion} in (1, 2)`),
    check('circunscripciones_version_valida', sql`${t.version} >= 1`),
    check('circunscripciones_fuente_valida', sql`char_length(${t.fuente}) between 1 and 300`),
    ...politicasDeSoloAgregarPorSoporte(),
  ],
);
