import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

type Columnas = Record<
  'naturaleza' | 'periodoDePrestacion' | 'repartoPorFuente' | 'descuentoProgramadoId',
  AnyPgColumn
>;

/** Lo que una línea dice de su prestación (aguinaldo o Bono 14) y del reparto de un embargo del finiquito por fuente. */
export function reglasDeLaPrestacion(t: Columnas) {
  return [
    check(
      'lineas_de_recibo_periodo_de_prestacion_valido',
      sql`${t.periodoDePrestacion} is null or (${t.naturaleza} in ('aguinaldo', 'bono_14') and extract(day from ${t.periodoDePrestacion}) = 1 and extract(month from ${t.periodoDePrestacion}) = case ${t.naturaleza} when 'aguinaldo' then 12 else 7 end)`,
    ),
    check(
      'lineas_de_recibo_reparto_valido',
      sql`${t.repartoPorFuente} is null or (${t.descuentoProgramadoId} is not null and jsonb_typeof(${t.repartoPorFuente}) = 'object' and ${t.repartoPorFuente} ?& array['salarial', 'indemnizacion', 'aguinaldo', 'bono14'])`,
    ),
  ];
}
