/** El período de una planilla, ambos extremos incluidos (`AAAA-MM-DD`). */
export interface PeriodoDeLaPlanilla {
  desde: string;
  hasta: string;
}

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Los días calendario entre dos fechas, ambas incluidas; cero o menos si `hasta` es anterior a `desde`. */
const diasEntre = (desde: string, hasta: string): number =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / MILISEGUNDOS_POR_DIA) + 1;

/**
 * Cuánto del devengo de una planilla pertenece al período de cómputo que cierra en `cierre`: todo si la planilla termina
 * el día del cierre o antes, nada si empieza después, y si lo cruza (una semana del 27-06 al 03-07) lo que le toca por
 * días calendario, igual que el prorrateo de P-36 = a. El resto va al período nuevo.
 */
export function parteDelPeriodoCerrado(
  montoCentavos: number,
  datos: { periodo: PeriodoDeLaPlanilla; cierre: string },
): number {
  const { periodo, cierre } = datos;
  const total = diasEntre(periodo.desde, periodo.hasta);
  if (total <= 0) return cierre >= periodo.hasta ? montoCentavos : 0;
  const hastaElCierre = cierre < periodo.hasta ? cierre : periodo.hasta;
  const cerrados = Math.min(Math.max(diasEntre(periodo.desde, hastaElCierre), 0), total);
  return Math.floor((montoCentavos * cerrados) / total);
}
