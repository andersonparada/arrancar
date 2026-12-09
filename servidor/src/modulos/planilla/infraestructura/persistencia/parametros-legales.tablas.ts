import { sql } from 'drizzle-orm';
import { check, date, numeric, text, unique } from 'drizzle-orm/pg-core';
import { idPrimario } from '../../../core/base-datos/columnas.js';
import { politicasDeSoloAgregarPorSoporte } from '../../../core/base-datos/politicas-de-soporte.js';
import { CLAVES_DE_PARAMETROS } from '../../dominio/parametros-legales.js';
import { columnasDeVigencia, esquemaPlanilla } from './esquema-planilla.tablas.js';

const CLAVES = sql.raw(CLAVES_DE_PARAMETROS.map((clave) => `'${clave}'`).join(', '));

/**
 * Cifras de la ley con su vigencia (tasas del IGSS, bonificación incentivo, límites de embargo…). De toda la
 * instalación; solo soporte las agrega (`docs/modulos/diseno-planilla.md` §3.4 y §5.1).
 */
export const parametrosLegales = esquemaPlanilla.table(
  'parametros_legales',
  {
    id: idPrimario(),
    clave: text().notNull(),
    vigenteDesde: date({ mode: 'string' }).notNull(),
    valor: numeric({ precision: 14, scale: 4 }).notNull(),
    ...columnasDeVigencia,
  },
  (t) => [
    unique('parametros_legales_vigencia_unica').on(t.clave, t.vigenteDesde, t.version),
    check('parametros_legales_clave_valida', sql`${t.clave} in (${CLAVES})`),
    check('parametros_legales_version_valida', sql`${t.version} >= 1`),
    check('parametros_legales_valor_valido', sql`${t.valor} >= 0`),
    check('parametros_legales_fuente_valida', sql`char_length(${t.fuente}) between 1 and 300`),
    ...politicasDeSoloAgregarPorSoporte(),
  ],
);
