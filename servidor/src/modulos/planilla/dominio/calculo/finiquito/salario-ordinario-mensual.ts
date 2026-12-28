import { CERO, fraccion, por, type Fraccion } from '../fraccion.js';
import { diasGanados } from './promedios.js';
import { diasSuspendidos } from './suspensiones.js';
import type { EntradaDeFiniquito, ReciboHistorico, SalarioPactado } from './tipos.js';

const MESES_DEL_ANIO = 12;
const DIAS_DE_LA_SEMANA = 7;
const DIVISOR_DEL_SEPTIMO = 6;

/** Cuántos pagos de la unidad hace un mes; la hora no dice cuántas se trabajan. */
function pagosPorMes(unidad: SalarioPactado['unidad'], divisorAnual: number): Fraccion | null {
  if (unidad === 'mes') return fraccion(1);
  if (unidad === 'quincena') return fraccion(2);
  if (unidad === 'dia') return fraccion(divisorAnual, MESES_DEL_ANIO);
  return unidad === 'semana' ? fraccion(divisorAnual, DIAS_DE_LA_SEMANA * MESES_DEL_ANIO) : null;
}

/** Los días en que se ganó el recibo, sin los suspendidos; si no queda ninguno, todos los ganados. */
function diasConSalario(recibo: ReciboHistorico, entrada: EntradaDeFiniquito): number {
  const { total, deLaCadena } = diasGanados(recibo, entrada.cadena);
  const suspendidos = diasSuspendidos(entrada.anotaciones ?? [], {
    rangos: deLaCadena,
    divisorDelSeptimo: entrada.configuracion.divisorDelSeptimo ?? DIVISOR_DEL_SEPTIMO,
  });
  return total > suspendidos ? total - suspendidos : total;
}

/** El último recibo con salario ordinario, llevado a un mes por los días en que se ganó. */
function mensualDelUltimoRecibo(entrada: EntradaDeFiniquito): Fraccion {
  const { historial, configuracion } = entrada;
  const ultimo = historial
    .filter(({ baseOrdinaria }) => baseOrdinaria > 0)
    .sort((a, b) => a.hasta.localeCompare(b.hasta))
    .at(-1);
  if (ultimo === undefined) return CERO;
  const diario = fraccion(ultimo.baseOrdinaria, diasConSalario(ultimo, entrada));
  return por(diario, fraccion(configuracion.divisorAnual, MESES_DEL_ANIO));
}

/**
 * El último salario ordinario mensual, en centavos: el pactado en la condición y, donde no hay tarifa de tiempo (destajo,
 * por hora), el del último recibo. Sirve cuando no quedó un día sin suspender con el cual promediar.
 */
export function salarioOrdinarioMensual(entrada: EntradaDeFiniquito): Fraccion {
  const pactado = entrada.salarioPactado ?? null;
  const porMes = pactado === null ? null : pagosPorMes(pactado.unidad, entrada.configuracion.divisorAnual);
  return porMes === null ? mensualDelUltimoRecibo(entrada) : por(fraccion(pactado!.monto), porMes);
}
