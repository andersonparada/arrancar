/**
 * Los números de comprobante con su año. Cuando la empresa no reinicia sus correlativos cada año el año es 0 y no se
 * escribe: nunca «8-0» ni «0-4».
 */
const sinAnio = (anio: number | null | undefined): boolean => !anio;

/** «8-2026», o «8» si no lleva año. */
export const numeroConAnio = (numero: number | string, anio: number | null | undefined, separador = '-'): string =>
  sinAnio(anio) ? String(numero) : `${numero}${separador}${anio}`;

/** «2026-4», o «4» si no lleva año. */
export const anioConNumero = (anio: number | null | undefined, numero: number | string, separador = '-'): string =>
  sinAnio(anio) ? String(numero) : `${anio}${separador}${numero}`;
