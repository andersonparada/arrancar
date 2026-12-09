import { hojasDe } from './resolucion-en-capas.js';

export type CapaDelFormato = 'base' | 'cuenta' | 'chequera';

/** De qué capa sale cada hoja del formato resuelto: `beneficiario.xMm` → `chequera`. */
export type OrigenDeLasHojas = Record<string, CapaDelFormato>;

interface CapasParaElOrigen {
  resuelto: unknown;
  ajustesDeLaCuenta: unknown;
  ajusteDeLaChequera: unknown;
  /** Las hojas del ajuste fino que no tienen dónde aplicarse: no cuentan como de la chequera. */
  huerfanos: readonly string[];
}

/** Las hojas de un objeto como rutas con punto; un objeto vacío no tiene ninguna. */
function rutasDe(valor: unknown): Set<string> {
  if (typeof valor !== 'object' || valor === null) return new Set();
  const rutas = Object.entries(valor).flatMap(([llave, contenido]) => hojasDe(contenido, llave));
  return new Set(rutas);
}

/**
 * Dice, hoja por hoja, si el valor del formato resuelto lo puso la chequera, la cuenta o viene de la base: gana la más
 * específica (§13.2), y un ajuste huérfano no cuenta.
 */
export function origenDeLasHojas(capas: CapasParaElOrigen): OrigenDeLasHojas {
  const deLaChequera = rutasDe(capas.ajusteDeLaChequera);
  for (const huerfano of capas.huerfanos) deLaChequera.delete(huerfano);
  const deLaCuenta = rutasDe(capas.ajustesDeLaCuenta);
  const origen: OrigenDeLasHojas = {};
  for (const hoja of rutasDe(capas.resuelto)) {
    origen[hoja] = deLaChequera.has(hoja) ? 'chequera' : deLaCuenta.has(hoja) ? 'cuenta' : 'base';
  }
  return origen;
}
