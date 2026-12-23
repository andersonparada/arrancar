/** La unidad de un lado de la comparación: la de Inventarios, si la tiene, y los textos con que se la conoce. */
export interface UnidadPactada {
  id: string | null;
  textos: string[];
}

export type ComparacionDeUnidad = 'igual' | 'distinta' | 'por_confirmar';

/** Sin tildes, mayúsculas ni espacios en los extremos. */
export const normalizarTexto = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

/**
 * Con la unidad de Inventarios en los dos lados manda el identificador. Si alguna solo tiene texto, es la misma cuando
 * coincide con el texto, el nombre o el símbolo de la otra; si no, solo quien conoce el trato lo sabe.
 */
export function compararUnidades(una: UnidadPactada, otra: UnidadPactada): ComparacionDeUnidad {
  if (una.id !== null && otra.id !== null) return una.id === otra.id ? 'igual' : 'distinta';
  const conocidos = new Set(una.textos.map(normalizarTexto));
  return otra.textos.some((texto) => conocidos.has(normalizarTexto(texto))) ? 'igual' : 'por_confirmar';
}
