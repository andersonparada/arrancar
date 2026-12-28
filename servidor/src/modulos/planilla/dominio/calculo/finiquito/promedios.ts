import type { Periodo } from '../../periodos-de-planilla.js';
import { CERO, fraccion, por, sumar, type Fraccion } from '../fraccion.js';
import { diasDelRango, interseccion } from './fechas.js';
import type { EntradaDeFiniquito, ReciboHistorico, RelacionEnCadena } from './tipos.js';

/** Qué base de los recibos se suma. */
export type BaseDelHistorial = 'baseOrdinaria' | 'baseVacaciones' | 'extraordinario';

const valorDe = (recibo: ReciboHistorico, base: BaseDelHistorial): number =>
  base === 'extraordinario' ? recibo.baseVacaciones - recibo.baseOrdinaria : recibo[base];

/** El recibo de una sola relación: sus días dentro de ella. Sin saber de cuál es, el recibo entero. */
function diasDeSuRelacion(recibo: ReciboHistorico, cadena: readonly RelacionEnCadena[]): Periodo {
  const relacion = cadena.find(({ relacionId }) => relacionId === recibo.relacionId);
  if (relacion === undefined) return recibo;
  return interseccion(recibo, { desde: relacion.desde, hasta: relacion.hasta ?? recibo.hasta }) ?? recibo;
}

/** Lo que un recibo ganó: en qué días son de la cadena de antigüedad y cuántos días son en total. */
export interface DiasGanados {
  deLaCadena: Periodo[];
  total: number;
}

/**
 * La única cuenta de los días de un recibo. El recibo guarda la semana (o quincena) entera de la planilla, pero solo se
 * ganó en los días con relación (ENERO-1); si cubre varias relaciones de la persona, se reparte entre los días de todas y
 * cada cadena se lleva los suyos, así cada quetzal se cuenta una sola vez (ENERO-2). Sin cadena o sin saber de qué
 * relación es, el recibo entero es de ella.
 */
export function diasGanados(recibo: ReciboHistorico, cadena: readonly RelacionEnCadena[] = []): DiasGanados {
  const relacionId = recibo.relacionId;
  const tramos =
    recibo.tramosCubiertos ?? (relacionId === undefined ? [] : [{ relacionId, ...diasDeSuRelacion(recibo, cadena) }]);
  if (tramos.length === 0) return { deLaCadena: [recibo], total: diasDelRango(recibo) };
  const suyas = new Set(cadena.map((relacion) => relacion.relacionId));
  const deLaCadena = tramos.filter((tramo) => suyas.size === 0 || suyas.has(tramo.relacionId));
  return { deLaCadena, total: tramos.reduce((dias, tramo) => dias + diasDelRango(tramo), 0) };
}

/** Los días de la cadena que caen dentro de la ventana. */
const diasEnLaVentana = ({ deLaCadena }: DiasGanados, ventana: Periodo): number =>
  deLaCadena.reduce((dias, tramo) => {
    const comun = interseccion(tramo, ventana);
    return comun === null ? dias : dias + diasDelRango(comun);
  }, 0);

/**
 * La suma de una base de los recibos dentro de la ventana. Un recibo que cruza el borde de la ventana entra
 * **prorrateado por días calendario** de la relación (P-36); nada se redondea: la fracción llega exacta al cálculo.
 */
export function sumaEnLaVentana(
  historial: readonly ReciboHistorico[],
  datos: { ventana: Periodo; base: BaseDelHistorial; cadena?: readonly RelacionEnCadena[] | undefined },
): Fraccion {
  return historial.reduce((suma, recibo) => {
    const ganados = diasGanados(recibo, datos.cadena);
    const dentro = diasEnLaVentana(ganados, datos.ventana);
    if (dentro === 0) return suma;
    return sumar(suma, por(fraccion(valorDe(recibo, datos.base)), fraccion(dentro, ganados.total)));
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
