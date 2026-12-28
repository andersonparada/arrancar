import type { EntradaDeFiniquito, SalarioDesde } from './tipos.js';

/** La condición que regía en una fecha: la última que empezó hasta ese día (la primera si es anterior a todas). */
function condicionEn(lista: readonly SalarioDesde[], fecha: string): SalarioDesde | undefined {
  const rigentes = lista.filter(({ desde }) => desde <= fecha);
  return rigentes[rigentes.length - 1] ?? lista[0];
}

/**
 * El salario mensual de sueldo fijo que regía en una fecha. Sin condiciones por fecha rige el vigente. `null` con jornal,
 * destajo o mixto, y con sueldo por semana.
 */
export function salarioMensualEn(
  entrada: Pick<EntradaDeFiniquito, 'salariosPorFecha' | 'salarioMensualVigente'>,
  fecha: string,
): number | null {
  const condicion = condicionEn(entrada.salariosPorFecha, fecha);
  return condicion === undefined ? entrada.salarioMensualVigente : condicion.salarioMensual;
}

/** ¿Cobraba sueldo fijo (por mes, quincena o semana) en esa fecha? Sin decirlo la condición, lo dice su salario mensual. */
export function conSueldoEn(
  entrada: Pick<EntradaDeFiniquito, 'salariosPorFecha' | 'salarioMensualVigente'>,
  fecha: string,
): boolean {
  return condicionEn(entrada.salariosPorFecha, fecha)?.conSueldo ?? salarioMensualEn(entrada, fecha) !== null;
}
