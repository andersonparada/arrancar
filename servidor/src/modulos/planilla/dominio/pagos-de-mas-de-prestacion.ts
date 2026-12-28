import type { PrestacionAnual } from './periodo-de-prestacion.js';

/** Una línea de recibo que paga aguinaldo o Bono 14 (centavos). */
export interface LineaDePrestacion {
  trabajadorId: string;
  relacionId: string;
  prestacion: PrestacionAnual;
  /** Primer día del período de la prestación que paga. */
  periodo: string;
  monto: number;
  /** Lo que de esta línea ya contaba el cómputo del finiquito como pagado a cuenta (la novedad de la que sale). */
  aCuenta: number;
  /** Sale de un concepto fijo de la condición: no la escribió nadie para esta planilla. */
  porCondicion: boolean;
}

/** Lo que una planilla paga a una persona de un período. */
export interface PagoDeUnPeriodo {
  trabajadorId: string;
  relacionId: string;
  prestacion: PrestacionAnual;
  periodo: string;
  monto: number;
  /** La suma de lo que el cómputo ya contaba como pagado a cuenta. */
  aCuenta: number;
}

const claveDe = ({
  trabajadorId,
  relacionId,
  prestacion,
  periodo,
}: Omit<PagoDeUnPeriodo, 'monto' | 'aCuenta'>): string => [trabajadorId, relacionId, prestacion, periodo].join('|');

type Acumulado = PagoDeUnPeriodo & { manual: boolean };

const sumar = (previo: Acumulado | undefined, { porCondicion, ...linea }: LineaDePrestacion): Acumulado => ({
  ...linea,
  monto: linea.monto + (previo?.monto ?? 0),
  aCuenta: linea.aCuenta + (previo?.aCuenta ?? 0),
  manual: !porCondicion || previo?.manual === true,
});

/**
 * Lo que la planilla paga por persona, relación y período, para compararlo con lo que corresponde. Un período que solo
 * paga el concepto fijo de la condición no entra: la diferencia de centavos de cada mes no es una decisión de nadie.
 */
export function pagosPorRevisar(lineas: readonly LineaDePrestacion[]): PagoDeUnPeriodo[] {
  const porClave = new Map<string, Acumulado>();
  for (const linea of lineas) porClave.set(claveDe(linea), sumar(porClave.get(claveDe(linea)), linea));
  return [...porClave.values()].filter(({ manual }) => manual).map(({ manual: _, ...pago }) => pago);
}
