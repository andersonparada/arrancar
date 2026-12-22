/** Los días de cada tramo del reporte de antigüedad, escritos en una línea («30, 60, 90»). */

/** Los números de una línea separada por comas o espacios; `null` si algo no es un entero mayor que cero. */
export function tramosDesdeTexto(texto: string): number[] | null {
  const partes = texto.split(/[\s,;]+/).filter(Boolean);
  if (!partes.length || !partes.every((parte) => /^[1-9]\d*$/.test(parte))) return null;
  return partes.map(Number);
}

export const textoDeTramos = (valor: unknown): string => (Array.isArray(valor) ? valor.join(', ') : '');

export const formatoDeTramos = (valor: unknown): string => `${textoDeTramos(valor)} días`;
