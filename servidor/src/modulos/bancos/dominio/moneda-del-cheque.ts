import { montoEnLetras, type LetrasDeMoneda } from '../../core/compartido/dominio/monto-en-letras.js';
import { MonedaSinLetras } from './errores-de-moneda.js';

/** La moneda en que se imprime un cheque: su símbolo y sus letras del catálogo (el quetzal no necesita las suyas). */
export interface MonedaDelCheque {
  codigo: string;
  simbolo: string;
  letras: LetrasDeMoneda | null;
}

export const QUETZALES_DEL_CHEQUE: MonedaDelCheque = { codigo: 'GTQ', simbolo: 'Q', letras: null };

/**
 * El monto con letras en mayúsculas, en la moneda del cheque: «MIL DÓLARES CON 25/100», «UN DÓLAR CON 00/100».
 * @throws MonedaSinLetras si es una moneda extranjera sin letras en el catálogo.
 */
export function montoEnLetrasDelCheque(centavos: number, moneda: MonedaDelCheque): string {
  if (moneda.codigo !== QUETZALES_DEL_CHEQUE.codigo && !moneda.letras) throw new MonedaSinLetras(moneda.codigo);
  return montoEnLetras(centavos, moneda.letras ?? undefined).toLocaleUpperCase('es-GT');
}
