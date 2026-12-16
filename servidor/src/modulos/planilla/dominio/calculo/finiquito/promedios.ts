import type { Periodo } from '../../periodos-de-planilla.js';
import { CERO, fraccion, por, sumar, type Fraccion } from '../fraccion.js';
import { diasDelRango, interseccion } from './fechas.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';

/** Qué base de los recibos se suma. */
export type BaseDelHistorial = 'baseOrdinaria' | 'baseVacaciones' | 'extraordinario';

const valorDe = (recibo: ReciboHistorico, base: BaseDelHistorial): number =>
  base === 'extraordinario' ? recibo.baseVacaciones - recibo.baseOrdinaria : recibo[base];

/**
 * La suma de una base de los recibos dentro de la ventana. Un recibo que cruza el borde de la ventana entra
 * **prorrateado por días calendario** (P-36); nada se redondea: la fracción llega exacta al cálculo.
 */
export function sumaEnLaVentana(
  historial: readonly ReciboHistorico[],
  datos: { ventana: Periodo; base: BaseDelHistorial },
): Fraccion {
  return historial.reduce((suma, recibo) => {
    const comun = interseccion(recibo, datos.ventana);
    if (comun === null) return suma;
    const parte = fraccion(diasDelRango(comun), diasDelRango(recibo));
    return sumar(suma, por(fraccion(valorDe(recibo, datos.base)), parte));
  }, CERO);
}

/**
 * ¿El historial cubre un período desde su inicio, o desde la antigüedad si esta es posterior? Un período anterior solo
 * se calcula si el sistema tiene los recibos desde ahí (§23.7.3 fila 1, §26.2): que un recibo lo toque no basta.
 */
export function historialCubreDesde(
  entrada: Pick<EntradaDeFiniquito, 'historial' | 'antiguedadDesde'>,
  inicioDelPeriodo: string,
): boolean {
  const primero = entrada.historial.map(({ desde }) => desde).sort()[0];
  const exigido = inicioDelPeriodo > entrada.antiguedadDesde ? inicioDelPeriodo : entrada.antiguedadDesde;
  return primero !== undefined && primero <= exigido;
}

/** ¿Faltan recibos del sistema desde el inicio de la antigüedad? Entonces lo anterior no se puede calcular y se avisa. */
export function faltaHistorial(entrada: Pick<EntradaDeFiniquito, 'historial' | 'antiguedadDesde'>): boolean {
  const primero = entrada.historial.map(({ desde }) => desde).sort()[0];
  return primero === undefined || primero > entrada.antiguedadDesde;
}
