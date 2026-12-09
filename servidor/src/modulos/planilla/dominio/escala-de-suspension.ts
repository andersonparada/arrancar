import type { EscalonDeSuspension } from './cifras.js';

/**
 * El escalón de CT art. 67 que cubre a un trabajador sin IGSS suspendido: el de mayor antigüedad mínima que cumple.
 * `escalones` son los vigentes en la fecha de la suspensión (uno por antigüedad mínima). `null` si aún no llega al primero.
 */
export function escalonQueCorresponde(
  escalones: readonly EscalonDeSuspension[],
  mesesDeAntiguedad: number,
): EscalonDeSuspension | null {
  const cumplidos = escalones.filter((escalon) => escalon.antiguedadMinimaMeses <= mesesDeAntiguedad);
  return cumplidos.reduce<EscalonDeSuspension | null>(
    (mejor, escalon) => (mejor && mejor.antiguedadMinimaMeses > escalon.antiguedadMinimaMeses ? mejor : escalon),
    null,
  );
}
