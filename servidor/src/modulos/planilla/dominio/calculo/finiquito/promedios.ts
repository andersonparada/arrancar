import type { Periodo } from '../../periodos-de-planilla.js';
import { CERO, fraccion, por, sumar, type Fraccion } from '../fraccion.js';
import { diasDelRango, interseccion } from './fechas.js';
import type { EntradaDeFiniquito, ReciboHistorico, RelacionEnCadena, TramoDeRelacion } from './tipos.js';

/** Qué base de los recibos se suma. */
export type BaseDelHistorial = 'baseOrdinaria' | 'baseVacaciones' | 'extraordinario';

const valorDe = (recibo: ReciboHistorico, base: BaseDelHistorial): number =>
  base === 'extraordinario' ? recibo.baseVacaciones - recibo.baseOrdinaria : recibo[base];

/** Los días con la fecha actual de su relación: la de quien se fue los corta. Sin saber de cuál es, quedan enteros. */
function diasDeSuRelacion(
  dias: Periodo & { relacionId?: string | undefined },
  cadena: readonly RelacionEnCadena[],
): Periodo {
  const relacion = cadena.find(({ relacionId }) => relacionId === dias.relacionId);
  if (relacion === undefined) return dias;
  return interseccion(dias, { desde: relacion.desde, hasta: relacion.hasta ?? dias.hasta }) ?? dias;
}

/** Los días de una relación que el recibo pagó: la parte que pesan en él y en qué fechas se ganó. */
export interface TramoGanado extends Periodo {
  peso: number;
}

/** Lo que un recibo ganó: los tramos de la cadena de antigüedad y cuántos días pesa el recibo en total. */
export interface DiasGanados {
  deLaCadena: TramoGanado[];
  total: number;
}

const ganado = (tramo: TramoDeRelacion, cadena: readonly RelacionEnCadena[]): TramoGanado => {
  const { desde, hasta } = diasDeSuRelacion(tramo, cadena);
  return { desde, hasta, peso: diasDelRango(tramo) };
};

/**
 * La única cuenta de los días de un recibo. El recibo guarda la semana (o quincena) entera de la planilla, pero solo se
 * ganó en los días con relación (ENERO-1); si cubre varias relaciones de la persona, se reparte entre los días de todas y
 * cada cadena se lleva los suyos, así cada quetzal se cuenta una sola vez (ENERO-2). El peso de cada tramo queda como se
 * guardó al calcular; si su relación terminó después, esa parte se reparte entre los días que sí duró. Sin cadena o sin
 * saber de qué relación es, el recibo entero es de ella.
 */
export function diasGanados(recibo: ReciboHistorico, cadena: readonly RelacionEnCadena[] = []): DiasGanados {
  const { relacionId, desde, hasta } = recibo;
  const tramos =
    recibo.tramosCubiertos ??
    (relacionId === undefined ? [] : [{ relacionId, ...diasDeSuRelacion({ relacionId, desde, hasta }, cadena) }]);
  if (tramos.length === 0)
    return { deLaCadena: [{ desde, hasta, peso: diasDelRango(recibo) }], total: diasDelRango(recibo) };
  const suyas = new Set(cadena.map((relacion) => relacion.relacionId));
  const deLaCadena = tramos.filter((tramo) => suyas.size === 0 || suyas.has(tramo.relacionId));
  return {
    deLaCadena: deLaCadena.map((tramo) => ganado(tramo, cadena)),
    total: tramos.reduce((dias, tramo) => dias + diasDelRango(tramo), 0),
  };
}

/** Qué parte del recibo cae en la ventana: el peso de cada tramo, según cuántos de sus días están dentro. */
const parteEnLaVentana = ({ deLaCadena, total }: DiasGanados, ventana: Periodo): Fraccion =>
  deLaCadena.reduce((parte, tramo) => {
    const comun = interseccion(tramo, ventana);
    if (comun === null) return parte;
    return sumar(parte, fraccion(tramo.peso * diasDelRango(comun), total * diasDelRango(tramo)));
  }, CERO);

/**
 * La suma de una base de los recibos dentro de la ventana. Un recibo que cruza el borde de la ventana entra
 * **prorrateado por días calendario** de la relación (P-36); nada se redondea: la fracción llega exacta al cálculo.
 */
export function sumaEnLaVentana(
  historial: readonly ReciboHistorico[],
  datos: { ventana: Periodo; base: BaseDelHistorial; cadena?: readonly RelacionEnCadena[] | undefined },
): Fraccion {
  return historial.reduce((suma, recibo) => {
    const parte = parteEnLaVentana(diasGanados(recibo, datos.cadena), datos.ventana);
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
