import { montoEnMoneda } from './avisos.js';
import { aQuetzales, MONEDA_DE_LIBROS } from './conversion-de-moneda.js';

/**
 * El tope de una «diferencia menor» (configuración de la empresa, en quetzales) y el tipo con que se pasa a quetzales lo
 * que está en otra moneda. El tope se compara siempre con el equivalente en quetzales de la diferencia, al tipo del
 * ajuste o del pago (respuesta U-1 del dictamen de Multimoneda, 2026-12-09).
 */
export interface TopeDeDiferencia {
  topeEnQuetzalesCentavos: number;
  /** Quetzales por unidad de la moneda del documento; se ignora si el documento es en quetzales. */
  tipoDeCambio: string;
}

/** Una diferencia puesta frente al tope: lo escrito, su equivalente en quetzales y el máximo. */
export interface ComparacionConElTope {
  montoCentavos: number;
  moneda: string;
  tipoDeCambio: string;
  equivalenteCentavos: number;
  topeEnQuetzalesCentavos: number;
}

/** El tope de documentos en quetzales (o de una pantalla que no cruza monedas): el tipo es uno. */
export const topeEnQuetzales = (topeEnQuetzalesCentavos: number): TopeDeDiferencia => ({
  topeEnQuetzalesCentavos,
  tipoDeCambio: '1',
});

/** La diferencia frente al tope: su equivalente en quetzales y si lo pasa. */
export function compararConElTope(
  tope: TopeDeDiferencia,
  diferencia: { montoCentavos: number; moneda?: string },
): ComparacionConElTope & { pasa: boolean } {
  const moneda = diferencia.moneda ?? MONEDA_DE_LIBROS;
  const equivalenteCentavos = aQuetzales(diferencia.montoCentavos, { moneda, tipoDeCambio: tope.tipoDeCambio });
  return {
    montoCentavos: diferencia.montoCentavos,
    moneda,
    tipoDeCambio: tope.tipoDeCambio,
    equivalenteCentavos,
    topeEnQuetzalesCentavos: tope.topeEnQuetzalesCentavos,
    pasa: equivalenteCentavos > tope.topeEnQuetzalesCentavos,
  };
}

/**
 * Cómo se dice que una diferencia pasó el tope: en quetzales, solo el máximo; en otra moneda las dos cifras, por ejemplo
 * «USD 3.30 = Q25.23 al tipo 7.64489; el máximo es Q25.00».
 */
export function textoDeLaComparacion(c: ComparacionConElTope): string {
  const maximo = montoEnMoneda(c.topeEnQuetzalesCentavos);
  if (c.moneda === MONEDA_DE_LIBROS) return `el máximo es ${maximo}`;
  const escrito = montoEnMoneda(c.montoCentavos, c.moneda);
  return `${escrito} = ${montoEnMoneda(c.equivalenteCentavos)} al tipo ${c.tipoDeCambio}; el máximo es ${maximo}`;
}
