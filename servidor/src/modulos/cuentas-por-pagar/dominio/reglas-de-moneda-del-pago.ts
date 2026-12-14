import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { MONEDA_DE_LIBROS } from './conversion-de-moneda.js';
import {
  FormaDePagoSoloEnQuetzales,
  MonedaDeLaNotaDistinta,
  MonedaDistintaEnLaReaplicacion,
  MonedasMezcladasEnElPago,
  TipoDeCambioDelPagoNoEditable,
} from './errores-de-pagos-en-moneda.js';

/**
 * La moneda de los cargos de un pago: una sola (PU-12).
 * @throws MonedasMezcladasEnElPago
 */
export function monedaDeLosCargos(monedas: readonly string[]): string {
  const distintas = [...new Set(monedas)];
  if (distintas.length > 1) throw new MonedasMezcladasEnElPago(distintas);
  return distintas[0] ?? MONEDA_DE_LIBROS;
}

/**
 * El efectivo y el cheque de apertura solo pagan cargos en quetzales (PU-13).
 * @throws FormaDePagoSoloEnQuetzales
 */
export function exigirCargosEnQuetzales(nombreDeLaForma: string, monedas: readonly string[]): void {
  const extranjera = monedas.find((moneda) => moneda !== MONEDA_DE_LIBROS);
  if (extranjera) throw new FormaDePagoSoloEnQuetzales(nombreDeLaForma, extranjera);
}

/**
 * Los cargos de la nota ligada son de la moneda de la nota (PU-13).
 * @throws MonedaDeLaNotaDistinta
 */
export function exigirMonedaDeLaNota(monedaDeLaNota: string, monedaDeLosCargos: string): void {
  if (monedaDeLaNota !== monedaDeLosCargos) throw new MonedaDeLaNotaDistinta(monedaDeLaNota, monedaDeLosCargos);
}

/**
 * Reaplicar cambia los cargos dentro de la moneda del pago.
 * @throws MonedaDistintaEnLaReaplicacion
 */
export function exigirMonedaDeLaReaplicacion(monedaDelPago: string, monedasDeLosCargos: readonly string[]): void {
  const otra = monedasDeLosCargos.find((moneda) => moneda !== monedaDelPago);
  if (otra) throw new MonedaDistintaEnLaReaplicacion(monedaDelPago, otra);
}

/**
 * El tipo del pago: el acordado, solo si se cruza entre quetzales y una moneda extranjera; si no, el de la referencia (que
 * no se edita, PU-6). Un tipo acordado se revisa como cualquier tipo de cambio.
 * @throws TipoDeCambioDelPagoNoEditable, TipoDeCambioInvalido
 */
export function tipoAcordadoDelPago(
  acordado: string | undefined,
  { monedaDeLosCargos: cargos, monedaDeLaCuenta: cuenta }: { monedaDeLosCargos: string; monedaDeLaCuenta: string },
): string | null {
  if (acordado === undefined || acordado.trim() === '') return null;
  if (cargos === cuenta) throw new TipoDeCambioDelPagoNoEditable();
  return TipoDeCambio.crear(acordado).valor;
}
