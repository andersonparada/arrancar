/** Las líneas escritas en un bloque de texto, cada una partida por sus puntos y comas. */
export const lineasDe = (bloque: string): string[][] =>
  bloque
    .trim()
    .split('\n')
    .map((linea) => linea.trim().split(';'));
