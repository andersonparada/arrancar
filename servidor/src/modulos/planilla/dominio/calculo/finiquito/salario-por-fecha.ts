import type { EntradaDeFiniquito } from './tipos.js';

/**
 * El salario mensual de sueldo fijo que regía en una fecha: el de la última condición que empezó hasta ese día (la primera
 * si la fecha es anterior a todas). Sin condiciones por fecha rige el vigente. `null` con jornal, destajo o mixto.
 */
export function salarioMensualEn(
  entrada: Pick<EntradaDeFiniquito, 'salariosPorFecha' | 'salarioMensualVigente'>,
  fecha: string,
): number | null {
  const { salariosPorFecha: lista } = entrada;
  if (lista.length === 0) return entrada.salarioMensualVigente;
  const rigentes = lista.filter(({ desde }) => desde <= fecha);
  return (rigentes[rigentes.length - 1] ?? lista[0])!.salarioMensual;
}
