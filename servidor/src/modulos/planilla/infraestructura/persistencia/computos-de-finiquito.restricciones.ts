import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'prestacion'
  | 'periodoDePrestacion'
  | 'metodo'
  | 'divisorAnual'
  | 'computoDesde'
  | 'computoHasta'
  | 'ventanaDesde'
  | 'ventanaHasta'
  | 'diasDeDerecho'
  | 'diasGozados'
  | 'diasPendientesIniciales'
  | 'diasComputados'
  | 'baseDeLaVentana'
  | 'salarioUsado'
  | 'calculado'
  | 'yaPagado'
  | 'monto'
  | 'provisionado',
  AnyPgColumn
>;

/** Las reglas de cada fila de los cómputos del finiquito: qué prestación, qué período y que el monto cuadre. */
export function reglasDeComputo(t: Columnas) {
  return [
    check('computos_de_finiquito_prestacion_valida', sql`${t.prestacion} in ('aguinaldo', 'bono_14', 'vacaciones')`),
    check('computos_de_finiquito_metodo_valido', sql`${t.metodo} in ('salario_vigente', 'promedio', 'doceava')`),
    check('computos_de_finiquito_divisor_valido', sql`${t.divisorAnual} in (360, 365)`),
    check(
      'computos_de_finiquito_rango_valido',
      sql`${t.computoHasta} >= ${t.computoDesde} and ${t.ventanaHasta} >= ${t.ventanaDesde}`,
    ),
    check(
      'computos_de_finiquito_periodo_valido',
      sql`(${t.prestacion} in ('aguinaldo', 'bono_14')) = (${t.periodoDePrestacion} is not null) and (${t.periodoDePrestacion} is null or (extract(day from ${t.periodoDePrestacion}) = 1 and extract(month from ${t.periodoDePrestacion}) = case ${t.prestacion} when 'aguinaldo' then 12 else 7 end))`,
    ),
    check(
      'computos_de_finiquito_vacaciones_con_dias',
      sql`(${t.prestacion} = 'vacaciones') = (${t.diasDeDerecho} is not null and ${t.diasGozados} is not null and ${t.diasPendientesIniciales} is not null) and (${t.prestacion} = 'vacaciones' or (${t.diasDeDerecho} is null and ${t.diasGozados} is null and ${t.diasPendientesIniciales} is null))`,
    ),
    check(
      'computos_de_finiquito_montos_validos',
      sql`${t.diasComputados} >= 0 and ${t.baseDeLaVentana} >= 0 and ${t.salarioUsado} >= 0 and ${t.calculado} >= 0 and ${t.yaPagado} >= 0 and ${t.monto} = greatest(${t.calculado} - ${t.yaPagado}, 0) and ${t.provisionado} >= 0`,
    ),
  ];
}
