import { esNitValido, Nit, normalizarNit } from '../../../core/compartido/dominio/objetos-valor/nit.js';

/**
 * Lo que dice un recibo o una constancia mientras su planilla no está aprobada. Fija: es prueba y no se configura
 * (`docs/modulos/diseno-planilla.md` §26.2).
 */
export const MARCA_DE_PROYECTO = 'PROYECTO – no válido como constancia de pago, no firmar';

/** El impreso es un proyecto mientras la planilla no esté aprobada ni pagada. */
export const esProyectoDeImpreso = (estado: string): boolean => estado !== 'aprobada' && estado !== 'pagada';

/** `2026-12-31` como `31-12-2026`. */
export const ddmmaaaa = (fecha: string): string => fecha.split('-').reverse().join('-');

/** `2026-12-31` como `31/12/2026`: las fechas del recibo de pago (la constancia conserva las de su texto). */
export const ddmmaaaaConBarras = (fecha: string): string => fecha.split('-').reverse().join('/');

/** El NIT con el guion de su dígito verificador; uno que no sea válido (dato anterior) sale como está. */
export function nitConGuion(nit: string): string {
  return esNitValido(normalizarNit(nit)) ? Nit.crear(nit).formateado() : nit;
}

/** El rótulo de una reimpresión: dice que es copia y de cuándo es la emisión original. */
export const rotuloDeReimpresion = (primeraEmision: string): string =>
  `Reimpresión, copia de la constancia emitida el ${ddmmaaaa(primeraEmision)}`;
