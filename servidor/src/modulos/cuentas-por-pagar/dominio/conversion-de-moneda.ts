import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';

/** La moneda de los libros: en ella el tipo es uno y el equivalente es el mismo monto. */
export const MONEDA_DE_LIBROS = 'GTQ';

/** Una moneda con el tipo (quetzales por unidad, texto) con que sus montos pasan a quetzales. */
export interface ConversionAQuetzales {
  moneda: string;
  tipoDeCambio: string;
}

/** Los quetzales que valen unos centavos de `moneda` al tipo dado (en quetzales, el mismo monto). */
export function aQuetzales(montoCentavos: number, { moneda, tipoDeCambio }: ConversionAQuetzales): number {
  if (moneda === MONEDA_DE_LIBROS) return montoCentavos;
  return TipoDeCambio.crear(tipoDeCambio).aQuetzales(montoCentavos);
}

/** Los centavos de `moneda` que valen unos quetzales al tipo dado (en quetzales, el mismo monto). */
export function aMoneda(montoEnQuetzalesCentavos: number, { moneda, tipoDeCambio }: ConversionAQuetzales): number {
  if (moneda === MONEDA_DE_LIBROS) return montoEnQuetzalesCentavos;
  return TipoDeCambio.crear(tipoDeCambio).aMoneda(montoEnQuetzalesCentavos);
}
