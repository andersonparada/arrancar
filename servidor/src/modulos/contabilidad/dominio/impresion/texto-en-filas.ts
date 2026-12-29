import type { BloqueImpreso, ColumnaImpresa, FilaImpresa } from './documento-impreso.js';

/** Cuántos caracteres caben en el ancho útil de una hoja con el tamaño de letra de las filas (cálculo conservador). */
export const CARACTERES_POR_LINEA = 205;
/** Lo más que dibuja el pincel en una celda (`maximo` de `dibujarCeldas`): un renglón más largo se cortaría con «…». */
export const CARACTERES_MAXIMOS_POR_CELDA = 119;
/** Cuántos caracteres caben en una línea de título de una tabla (letra más grande; el pincel corta a 120). */
export const CARACTERES_POR_TITULO = 110;

/** Tope de renglones de una celda: lo demás (texto hostil o desmedido) se corta con «…» para no gastar folios. */
export const MAXIMO_DE_RENGLONES = 12;

/** Las palabras del texto, con las que no caben en un renglón cortadas a la fuerza. */
function trozosDe(texto: string, limite: number): string[] {
  const patron = new RegExp(`.{1,${limite}}`, 'gu');
  return texto
    .split(/\s+/)
    .filter((palabra) => palabra !== '')
    .flatMap((palabra) => palabra.match(patron) ?? []);
}

/** Con el tope de renglones: el último se corta con «…» si hay más. */
function conTope(renglones: string[], limite: number): string[] {
  if (renglones.length === 0) return [''];
  if (renglones.length <= MAXIMO_DE_RENGLONES) return renglones;
  const visibles = renglones.slice(0, MAXIMO_DE_RENGLONES);
  visibles[MAXIMO_DE_RENGLONES - 1] = `${visibles[MAXIMO_DE_RENGLONES - 1]!.slice(0, limite - 1)}…`;
  return visibles;
}

/** Parte un texto en renglones de hasta `ancho` caracteres, cortando en espacios (y las palabras más largas, a la fuerza). */
export function partirTexto(texto: string, ancho: number): string[] {
  const limite = Math.max(1, ancho);
  const renglones: string[] = [];
  for (const trozo of trozosDe(texto, limite)) {
    const ultimo = renglones.length - 1;
    if (ultimo >= 0 && renglones[ultimo]!.length + 1 + trozo.length <= limite) renglones[ultimo] += ` ${trozo}`;
    else renglones.push(trozo);
  }
  return conTope(renglones, limite);
}

/** Como `partirTexto`, pero conserva los espacios con que empieza el texto (la sangría de las filas de los estados). */
function partirConSangria(texto: string, ancho: number): string[] {
  const sangria = texto.match(/^ */)![0];
  return partirTexto(texto.trimStart(), ancho - sangria.length).map((renglon) => `${sangria}${renglon}`);
}

function anchosEnCaracteres(columnas: readonly ColumnaImpresa[]): number[] {
  const total = columnas.reduce((suma, c) => suma + c.peso, 0);
  return columnas.map((c) =>
    Math.min(CARACTERES_MAXIMOS_POR_CELDA, Math.floor((CARACTERES_POR_LINEA * c.peso) / total) - 3),
  );
}

/** Una fila cuyo texto no cabe en una línea se reparte en varias; las de continuación llevan solo lo que sobra. */
export function partirFila(fila: FilaImpresa, columnas: readonly ColumnaImpresa[]): FilaImpresa[] {
  const anchos = anchosEnCaracteres(columnas);
  const partes = fila.celdas.map((celda, i) =>
    columnas[i]?.alinear === 'left' && celda.length > anchos[i]! ? partirConSangria(celda, anchos[i]!) : [celda],
  );
  const alto = Math.max(1, ...partes.map((p) => p.length));
  const estiloDeContinuacion = fila.estilo === 'total' ? 'subtotal' : fila.estilo;
  return Array.from({ length: alto }, (_, n) => ({
    ...fila,
    celdas: partes.map((p) => p[n] ?? ''),
    estilo: n === 0 ? fila.estilo : estiloDeContinuacion,
  }));
}

/** El bloque con todas sus filas ya partidas al ancho de sus columnas: así las hojas se cuentan sobre lo que se dibuja. */
export const bloqueAjustadoAlAncho = (bloque: BloqueImpreso): BloqueImpreso => ({
  ...bloque,
  filas: bloque.filas.flatMap((fila) => partirFila(fila, bloque.columnas)),
});
