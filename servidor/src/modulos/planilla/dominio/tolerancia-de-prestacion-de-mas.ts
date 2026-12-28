/** El menor y el mayor tope, en centavos: fijos para que un porcentaje mal puesto no deje pasar un pago doble. */
const TOPE_MINIMO = 100;
const TOPE_MAXIMO = 1_500;

/** El porcentaje llega con hasta dos decimales: se opera en centésimos para no usar fracciones binarias. */
const CENTESIMOS_POR_CIENTO = 10_000;

/** Lo que corresponde de un período y todo lo pagado de él (centavos). */
export interface CifrasDeLaPrestacion {
  /** `null` si no hay con qué calcularlo. */
  corresponde: number | null;
  pagado: number;
}

/**
 * Hasta cuánto de más se paga sin pedir motivo: el porcentaje de lo que corresponde (truncado al centavo), con mínimo de
 * Q1.00 y máximo de Q15.00. Con 0 %, nada.
 */
export function topeDeTolerancia(corresponde: number, porcentaje: number): number {
  if (porcentaje <= 0) return 0;
  const proporcional = Math.floor((corresponde * Math.round(porcentaje * 100)) / CENTESIMOS_POR_CIENTO);
  return Math.min(Math.max(proporcional, TOPE_MINIMO), TOPE_MAXIMO);
}

/**
 * Si lo pagado de más de aguinaldo o Bono 14 no pide motivo (ENERO-1): se mide sobre todo lo pagado del período. Nunca se
 * tolera un exceso igual o mayor que lo que corresponde (un pago doble), ni sin con qué calcular.
 */
export function seTolera({ corresponde, pagado }: CifrasDeLaPrestacion, porcentaje: number): boolean {
  if (corresponde === null) return false;
  const exceso = pagado - corresponde;
  return exceso > 0 && exceso < corresponde && exceso <= topeDeTolerancia(corresponde, porcentaje);
}
