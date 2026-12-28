import type { Periodo } from '../../periodos-de-planilla.js';
import { CERO, entre, esCero, fraccion, por, sumar, type Fraccion } from '../fraccion.js';
import { diasDelRango, interseccion } from './fechas.js';
import type { EntradaDeFiniquito, ReciboHistorico, RelacionEnCadena, TramoDeRelacion } from './tipos.js';

/** Qué base de los recibos se suma. */
export type BaseDelHistorial = 'baseOrdinaria' | 'baseVacaciones' | 'extraordinario';

const valorDe = (recibo: ReciboHistorico, base: BaseDelHistorial): number =>
  base === 'extraordinario' ? recibo.baseVacaciones - (recibo.baseOrdinaria - (recibo.gozado ?? 0)) : recibo[base];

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

/** Lo que un recibo ganó: los tramos de la cadena de antigüedad, los demás y cuántos días pesa el recibo en total. */
export interface DiasGanados {
  deLaCadena: TramoGanado[];
  deOtras: TramoGanado[];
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
  if (tramos.length === 0) {
    const peso = diasDelRango(recibo);
    return { deLaCadena: [{ desde, hasta, peso }], deOtras: [], total: peso };
  }
  const suyas = new Set(cadena.map((relacion) => relacion.relacionId));
  const esSuyo = (tramo: TramoDeRelacion): boolean => suyas.size === 0 || suyas.has(tramo.relacionId);
  const ganados = (lista: readonly TramoDeRelacion[]) => lista.map((tramo) => ganado(tramo, cadena));
  return {
    deLaCadena: ganados(tramos.filter(esSuyo)),
    deOtras: ganados(tramos.filter((tramo) => !esSuyo(tramo))),
    total: tramos.reduce((dias, tramo) => dias + diasDelRango(tramo), 0),
  };
}

/** Cuántos días de un rango tienen salario: los suyos sin los suspendidos. */
const diasConSalario = (rango: Periodo, suspendidas: ReadonlySet<string>): number =>
  diasDelRango(rango) - [...suspendidas].filter((fecha) => rango.desde <= fecha && fecha <= rango.hasta).length;

/** Lo que pesan unos tramos: cada uno según cuántos de sus días con salario caen en el rango (sin rango, todos). */
const pesoDe = (
  tramos: readonly TramoGanado[],
  { rango, suspendidas }: { rango?: Periodo; suspendidas: ReadonlySet<string> },
): Fraccion =>
  tramos.reduce((suma, tramo) => {
    const comun = rango === undefined ? tramo : interseccion(tramo, rango);
    if (comun === null) return suma;
    return sumar(suma, fraccion(tramo.peso * diasConSalario(comun, suspendidas), diasDelRango(tramo)));
  }, CERO);

/**
 * Qué parte del recibo cae en la ventana: se reparte entre sus días con salario, así los suspendidos no se llevan nada.
 * Si todos sus días están suspendidos y aun así pagó algo, se reparte entre todos.
 */
function parteEnLaVentana(
  dias: DiasGanados,
  { ventana, suspendidas }: { ventana: Periodo; suspendidas: ReadonlySet<string> },
): Fraccion {
  const total = pesoDe([...dias.deLaCadena, ...dias.deOtras], { suspendidas });
  if (esCero(total))
    return entre(pesoDe(dias.deLaCadena, { rango: ventana, suspendidas: new Set() }), fraccion(dias.total));
  return entre(pesoDe(dias.deLaCadena, { rango: ventana, suspendidas }), total);
}

/**
 * La suma de una base de los recibos dentro de la ventana. Un recibo que cruza el borde de la ventana entra
 * **prorrateado por sus días con salario** de la relación (P-36; los suspendidos no ganaron nada); nada se redondea: la
 * fracción llega exacta al cálculo.
 */
export function sumaEnLaVentana(
  historial: readonly ReciboHistorico[],
  datos: {
    ventana: Periodo;
    base: BaseDelHistorial;
    cadena?: readonly RelacionEnCadena[] | undefined;
    suspendidas?: ReadonlySet<string> | undefined;
  },
): Fraccion {
  const { ventana, suspendidas = new Set<string>() } = datos;
  return historial.reduce((suma, recibo) => {
    const parte = parteEnLaVentana(diasGanados(recibo, datos.cadena), { ventana, suspendidas });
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
