import type { LineaCalculada } from './salida.js';

/**
 * La cuota laboral fijada a mano nunca pasa de la legal (§37.23, punto 11): si otra línea bajó el salario, se recorta a
 * la legal y conserva su motivo. No aplica a quien no cotiza, que no tiene cuota legal con la que medir.
 */
export function recortarALaLegal<T extends LineaCalculada>(
  lineas: readonly T[],
  legal: number,
): { lineas: T[]; recortada: boolean } {
  const excede = (linea: T) =>
    linea.naturaleza === 'igss_laboral' && linea.origen === 'ajuste_manual' && linea.monto > legal;
  return {
    lineas: lineas.map((linea) => (excede(linea) ? { ...linea, monto: legal } : linea)),
    recortada: lineas.some(excede),
  };
}
