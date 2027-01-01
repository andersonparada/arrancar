import type { ReciboHistorico } from '../calculo/finiquito/tipos.js';
import {
  aEntero,
  CERO,
  entre,
  esCero,
  fraccion,
  menor,
  por,
  restar,
  sumar,
  type Fraccion,
} from '../calculo/fraccion.js';
import { numeroDeTexto } from '../calculo/dinero.js';
import { diasDelPeriodo } from '../periodos-de-planilla.js';

/** El concepto de sistema de la línea «Complemento de vacaciones» (PL-COM-e). */
export const CONCEPTO_DE_COMPLEMENTO_DE_VACACIONES = 'complemento_de_vacaciones';

/**
 * El sueldo que un recibo ya pagó por los días del goce que abarca, sin redondear: su sueldo entre sus días pagados (al
 * mes, 30; a la semana, 7), por los días del goce, sin pasar de lo que pagó; si el goce cubre todo el recibo, todo.
 */
function delRecibo(recibo: ReciboHistorico, fechas: readonly string[]): Fraccion {
  const { sueldo = 0, desde, hasta, diasPagados = '0' } = recibo;
  const cuantos = fechas.filter((fecha) => desde <= fecha && fecha <= hasta).length;
  if (sueldo === 0 || cuantos === 0) return CERO;
  const delPeriodo = diasDelPeriodo({ desde, hasta });
  if (cuantos >= delPeriodo) return fraccion(sueldo);
  const pagados = numeroDeTexto(diasPagados);
  const dias = esCero(pagados) ? fraccion(delPeriodo) : pagados;
  return menor(fraccion(sueldo), entre(fraccion(sueldo * cuantos), dias));
}

const pagadoDe = (recibos: readonly ReciboHistorico[], fechas: readonly string[]): Fraccion =>
  recibos.reduce((suma, recibo) => sumar(suma, delRecibo(recibo, fechas)), CERO);

/** Lo que ya se pagó de sueldo por esas fechas, en centavos. */
export const sueldoPagadoDeLosDias = (recibos: readonly ReciboHistorico[], fechas: readonly string[]): number =>
  aEntero(pagadoDe(recibos, fechas));

/**
 * Si alguno de esos días no tiene su sueldo en un recibo vigente (la ordinaria se anuló): medir así el complemento
 * pagaría otra vez ese sueldo cuando la ordinaria se rehaga.
 */
export const hayDiasSinSueldoPagado = (recibos: readonly ReciboHistorico[], fechas: readonly string[]): boolean =>
  !fechas.every((fecha) => recibos.some(({ sueldo, desde, hasta }) => sueldo && desde <= fecha && fecha <= hasta));

/**
 * Los recibos con el sueldo de los días gozados «con su sueldo» fuera de la base de vacaciones y dentro de lo gozado: así
 * quedan como los de un goce pagado en planilla y esos días no diluyen el promedio del año siguiente (CT art. 134).
 */
export function sinElSueldoDeLosGoces(
  recibos: readonly ReciboHistorico[],
  fechas: readonly string[],
): ReciboHistorico[] {
  return recibos.map((recibo) => {
    const suyo = aEntero(delRecibo(recibo, fechas));
    if (suyo === 0) return recibo;
    return { ...recibo, baseVacaciones: recibo.baseVacaciones - suyo, gozado: (recibo.gozado ?? 0) + suyo };
  });
}

/**
 * Lo que falta a quien goza «con su sueldo» (CT art. 134): lo que valen sus vacaciones menos el sueldo ya pagado por esos
 * mismos días, redondeado una sola vez. Solo cuando el promedio pasa de su sueldo por comisiones u horas extra.
 */
export function complementoDelGoce(
  diario: { tramos: readonly { diario: Fraccion; dias: number }[]; elPromedioSuperaElSueldo: boolean },
  { recibos, fechas }: { recibos: readonly ReciboHistorico[]; fechas: readonly string[] },
): number {
  if (!diario.elPromedioSuperaElSueldo) return 0;
  const valen = diario.tramos.reduce((suma, tramo) => sumar(suma, por(tramo.diario, fraccion(tramo.dias))), CERO);
  return Math.max(0, aEntero(restar(valen, pagadoDe(recibos, fechas))));
}
