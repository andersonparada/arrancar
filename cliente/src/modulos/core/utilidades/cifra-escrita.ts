/**
 * Lectura estricta de una cifra que no puede ser negativa ni llevar más decimales de los que se guardan: nunca redondea
 * ni toma lo ilegible como cero. Sin Vue.
 */

import { aCentavos } from './conversion-de-montos';
import { errorDeNumeroEscrito, sinMiles, textoNormalizado } from './numero-escrito';

export const SIN_SIGNO_MENOS = 'Escriba la cifra sin el signo menos.';

const demasiadosDecimales = (decimales: number): string => {
  if (decimales === 0) return 'Escriba un número entero, sin decimales.';
  return `Use como máximo ${decimales} ${decimales === 1 ? 'decimal' : 'decimales'}: la cifra no se redondea sola.`;
};

/** Si lo escrito (ya limpio) tiene más decimales que significan algo: «1.500» tiene uno solo. */
export const pasaDeDecimales = (limpio: string, decimales: number): boolean =>
  new RegExp(`\\.\\d{${decimales},}[1-9]`).test(limpio);

/** Qué corregir en una cifra escrita; `null` si está vacía o sirve tal como está. */
export function errorDeCifra(escrito: string | number | null | undefined, decimales = 2): string | null {
  const texto = String(escrito ?? '').trim();
  if (texto === '') return null;
  const malEscrito = errorDeNumeroEscrito(texto);
  if (malEscrito) return malEscrito;
  const limpio = sinMiles(texto);
  if (limpio.startsWith('-')) return SIN_SIGNO_MENOS;
  return pasaDeDecimales(limpio, decimales) ? demasiadosDecimales(decimales) : null;
}

/** Qué corregir en un monto de dinero (sin signo, hasta dos decimales). */
export const errorDeMonto = (escrito: string | number | null | undefined): string | null => errorDeCifra(escrito, 2);

/** Qué corregir en una cantidad de inventario o de venta (sin signo, hasta cuatro decimales). */
export const errorDeCantidad = (escrito: string | number | null | undefined): string | null => errorDeCifra(escrito, 4);

/** Qué corregir en una cuenta de piezas (billetes, monedas, personas): entero sin signo. */
export const errorDeUnidades = (escrito: string | number | null | undefined): string | null => errorDeCifra(escrito, 0);

/** Los centavos de un monto escrito; vacío es cero y `null` es «no se puede leer tal como está». */
export function centavosDeMonto(escrito: string | number | null | undefined): number | null {
  const texto = String(escrito ?? '').trim();
  if (texto === '') return 0;
  return errorDeMonto(texto) ? null : aCentavos(textoNormalizado(sinMiles(texto)));
}
