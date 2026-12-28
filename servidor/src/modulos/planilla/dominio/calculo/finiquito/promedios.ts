import type { Periodo } from '../../periodos-de-planilla.js';
import { CERO, fraccion, por, sumar, type Fraccion } from '../fraccion.js';
import { diasDelRango, interseccion } from './fechas.js';
import type { EntradaDeFiniquito, ReciboHistorico, RelacionEnCadena } from './tipos.js';

/** Qué base de los recibos se suma. */
export type BaseDelHistorial = 'baseOrdinaria' | 'baseVacaciones' | 'extraordinario';

const valorDe = (recibo: ReciboHistorico, base: BaseDelHistorial): number =>
  base === 'extraordinario' ? recibo.baseVacaciones - recibo.baseOrdinaria : recibo[base];

/**
 * Los días del recibo en que hubo relación. El recibo guarda la semana (o quincena) entera de la planilla, pero quien
 * entra o se va a media semana solo ganó en sus días (ENERO-1). Sin saber de qué relación es, el recibo entero.
 */
function periodoGanado(recibo: ReciboHistorico, cadena: readonly RelacionEnCadena[]): Periodo {
  const relacion = cadena.find(({ relacionId }) => relacionId === recibo.relacionId);
  if (relacion === undefined) return recibo;
  return interseccion(recibo, { desde: relacion.desde, hasta: relacion.hasta ?? recibo.hasta }) ?? recibo;
}

/**
 * La suma de una base de los recibos dentro de la ventana. Un recibo que cruza el borde de la ventana entra
 * **prorrateado por días calendario** de la relación (P-36); nada se redondea: la fracción llega exacta al cálculo.
 */
export function sumaEnLaVentana(
  historial: readonly ReciboHistorico[],
  datos: { ventana: Periodo; base: BaseDelHistorial; cadena?: readonly RelacionEnCadena[] | undefined },
): Fraccion {
  return historial.reduce((suma, recibo) => {
    const ganado = periodoGanado(recibo, datos.cadena ?? []);
    const comun = interseccion(ganado, datos.ventana);
    if (comun === null) return suma;
    const parte = fraccion(diasDelRango(comun), diasDelRango(ganado));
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
