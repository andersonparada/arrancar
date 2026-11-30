import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<'moneda' | 'tipoDeCambio' | 'fechaDelTipoDeCambio' | 'totalEnMoneda' | 'total', AnyPgColumn>;

/** La moneda del documento: en quetzales no hay cambio; en otra moneda, el tipo y su fecha son obligatorios. */
export const restriccionesDeMoneda = (t: Columnas) => [
  check('documentos_total_en_moneda_positivo', sql`${t.totalEnMoneda} > 0`),
  check(
    'documentos_quetzales_sin_cambio',
    sql`${t.moneda} <> 'GTQ' or (${t.tipoDeCambio} = 1 and ${t.totalEnMoneda} = ${t.total} and ${t.fechaDelTipoDeCambio} is null)`,
  ),
  check(
    'documentos_extranjera_con_tipo',
    sql`${t.moneda} = 'GTQ' or (${t.tipoDeCambio} > 0 and ${t.fechaDelTipoDeCambio} is not null)`,
  ),
];
