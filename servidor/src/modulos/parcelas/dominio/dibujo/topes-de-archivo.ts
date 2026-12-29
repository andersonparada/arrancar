/**
 * Los topes de un archivo subido (§8 del diseño). Se cuentan antes de validar ninguna figura, porque revisar cruces es
 * lo que cuesta; pasar uno rechaza el archivo entero.
 */
import { ArchivoConDemasiadasFiguras, ArchivoSinFiguras } from './errores-de-archivo.js';
import type { FiguraCruda } from './figura-leida.js';
import { TOPES } from './geometria.js';

export const TOPES_DE_ARCHIVO = { figuras: 200, verticesPorFigura: TOPES.vertices, vertices: 10_000 } as const;

/** Los vértices de una figura, sin contar el punto que cierra cada anillo. */
export function verticesDe({ partes }: FiguraCruda): number {
  return partes.flat().reduce((suma, anillo) => {
    const [primero, ultimo] = [anillo[0], anillo.at(-1)];
    const cerrado = anillo.length > 1 && primero?.[0] === ultimo?.[0] && primero?.[1] === ultimo?.[1];
    return suma + anillo.length - (cerrado ? 1 : 0);
  }, 0);
}

/** @throws ArchivoSinFiguras o ArchivoConDemasiadasFiguras. */
export function exigirTopesDeArchivo(figuras: FiguraCruda[]): void {
  if (figuras.length === 0) throw new ArchivoSinFiguras();
  const { figuras: maximoDeFiguras, verticesPorFigura, vertices } = TOPES_DE_ARCHIVO;
  if (figuras.length > maximoDeFiguras) throw new ArchivoConDemasiadasFiguras(`${maximoDeFiguras} figuras`);
  const conteos = figuras.map(verticesDe);
  if (conteos.some((n) => n > verticesPorFigura)) {
    throw new ArchivoConDemasiadasFiguras(`${verticesPorFigura} puntos en una figura`);
  }
  if (conteos.reduce((suma, n) => suma + n, 0) > vertices) {
    throw new ArchivoConDemasiadasFiguras(`${vertices} puntos en total`);
  }
}
