import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';

/**
 * Los litros se escriben como texto («12.5», «12,50»). Para sumar sin errores de decimales se trabaja en centilitros
 * enteros, igual que el servidor.
 */

/** Un número de litros escrito con hasta dos decimales; `null` si no lo es (vacío no es un número). */
export function aCentilitros(texto: string): number | null {
  const limpio = sinMiles(texto.trim());
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  return Math.round(Number(limpio) * 100);
}

/** Lo escrito en un destino opcional: vacío vale cero; algo que no es número, `null`. */
export const centilitrosOCero = (texto: string): number | null => (texto.trim() === '' ? 0 : aCentilitros(texto));

/** Centilitros como el texto con dos decimales que espera el servidor («1250» es «12.50»). */
export function deCentilitros(centilitros: number): string {
  return (centilitros / 100).toFixed(2);
}
