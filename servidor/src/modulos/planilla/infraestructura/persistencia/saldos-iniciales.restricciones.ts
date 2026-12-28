import { sql } from 'drizzle-orm';
import { check, index, unique, type AnyPgColumn } from 'drizzle-orm/pg-core';

type Columnas = Record<
  | 'empresaId'
  | 'relacionId'
  | 'trabajadorId'
  | 'ordinarioDesdeDic'
  | 'ordinarioDesdeJul'
  | 'promedioUltimos6Meses'
  | 'diasDeVacacionesPendientes'
  | 'diasGozadosACuenta'
  | 'diasSuspendidosDesdeDic'
  | 'diasSuspendidosDesdeJul'
  | 'provisionAguinaldo'
  | 'provisionBono14'
  | 'provisionVacaciones'
  | 'provisionIndemnizacion'
  | 'isrRetenidoEnElAnio'
  | 'aguinaldoPagadoDelPeriodo'
  | 'bono14PagadoDelPeriodo'
  | 'promedioDiarioDeVacaciones'
  | 'aguinaldoPendientePeriodoAnterior'
  | 'bono14PendientePeriodoAnterior',
  AnyPgColumn
>;

/** Cada monto y cada cantidad acumulada es de cero en adelante. */
function noNegativos(t: Columnas) {
  const acumulados = [
    t.ordinarioDesdeDic,
    t.ordinarioDesdeJul,
    t.promedioUltimos6Meses,
    t.diasDeVacacionesPendientes,
    t.diasGozadosACuenta,
    t.diasSuspendidosDesdeDic,
    t.diasSuspendidosDesdeJul,
    t.provisionAguinaldo,
    t.provisionBono14,
    t.provisionVacaciones,
    t.provisionIndemnizacion,
    t.isrRetenidoEnElAnio,
    t.aguinaldoPagadoDelPeriodo,
    t.bono14PagadoDelPeriodo,
    t.promedioDiarioDeVacaciones,
    t.aguinaldoPendientePeriodoAnterior,
    t.bono14PendientePeriodoAnterior,
  ];
  const condiciones = acumulados.map((columna) => sql`${columna} >= 0`);
  return check('saldos_iniciales_no_negativos', sql.join(condiciones, sql` and `));
}

/** El único por relación, el índice por persona y las reglas de forma; el dominio y Zod las repiten con mensajes claros. */
export function reglasDeSaldoInicial(t: Columnas) {
  return [
    unique('saldos_iniciales_relacion_unico').on(t.empresaId, t.relacionId),
    index('saldos_iniciales_trabajador_idx').on(t.trabajadorId),
    noNegativos(t),
  ];
}
