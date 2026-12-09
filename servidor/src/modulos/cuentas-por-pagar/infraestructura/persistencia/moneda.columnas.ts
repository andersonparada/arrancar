import { sql } from 'drizzle-orm';
import { char, check, numeric, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { monedas } from '../../../core/monedas/infraestructura/persistencia/monedas.tablas.js';

/**
 * Las columnas de moneda de Cuentas por pagar (`docs/modulos/diseno-multimoneda.md` §6.5). En este módulo el monto es la
 * deuda: queda en la moneda del documento y al lado va su equivalente en quetzales. Lo existente nace en `GTQ`, tipo 1
 * y equivalente igual al monto.
 */

/** La moneda de una fila que apunta a otra con llave compuesta (la base impide mezclar monedas). */
export const monedaDeLaFila = () => char({ length: 3 }).notNull().default('GTQ');

/** La moneda de una fila raíz: además es una moneda que existe en `core.monedas`. */
export const monedaConLlave = () => monedaDeLaFila().references(() => monedas.codigo);

/** El tipo de cambio aplicado (no es dinero: ocho decimales). */
export const tipoDeCambio = () => numeric({ precision: 16, scale: 8 }).notNull().default('1');

/** Un monto en quetzales, escrito siempre por el dominio. */
export const montoEnQuetzales = () => numeric({ precision: 14, scale: 2 }).notNull();

/** Las columnas que revisa el `check` de «quetzales sin cambio». */
type Columnas = Record<'moneda' | 'tipoDeCambio' | 'monto' | 'montoEnQuetzales', AnyPgColumn>;

/** Quetzales: tipo 1 y equivalente igual al monto. `tabla` da el nombre `<tabla>_quetzales_sin_cambio`. */
export const quetzalesSinCambio = (tabla: string, t: Columnas) =>
  check(
    `${tabla}_quetzales_sin_cambio`,
    sql`${t.moneda} <> 'GTQ' or (${t.tipoDeCambio} = 1 and ${t.montoEnQuetzales} = ${t.monto})`,
  );
