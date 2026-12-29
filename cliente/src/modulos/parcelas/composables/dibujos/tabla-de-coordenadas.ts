/**
 * Entiende las coordenadas pegadas o escritas, una fila por punto: nombre (opcional), X, Y, o la
 * tabla completa del agrimensor. La pantalla muestra cómo se
 * entendió cada fila y al servidor solo van números. Sin Vue.
 */
import { columnasDe, encabezadoDe, type Tabla } from './columnas-de-tabla';
import type { Punto } from './proyeccion';

export const FILAS_DE_TABLA = { minimo: 3, maximo: 500 } as const;
const CIFRAS = { minima: -1_000_000, maxima: 3_000_000 };

export interface FilaEntendida extends Punto {
  nombre: string;
}

export interface TablaEntendida {
  filas: FilaEntendida[];
  /** Lo que no se entendió y cómo corregirlo; con alguno no se envía. */
  problemas: string[];
}

/** «1,618,268.7» (miles con coma), «1.618.268,7» o «498567,4» (coma decimal) y «498567.4». */
export function cifraEscrita(texto: string): number | null {
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(texto)) return Number(texto.replaceAll(',', ''));
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(texto)) return Number(texto.replaceAll('.', '').replace(',', '.'));
  if (/^-?\d+,\d+$/.test(texto)) return Number(texto.replace(',', '.'));
  return /^-?\d+(\.\d+)?$/.test(texto) ? Number(texto) : null;
}

function filaDe(linea: string, numero: number, tabla: Tabla): FilaEntendida | string {
  const columnas = columnasDe(linea, tabla, cifraEscrita);
  if (!columnas)
    return `Fila ${numero}: no se sabe cuáles columnas son la X y la Y. Traiga solo tres columnas: nombre, X, Y, con punto decimal.`;
  const { nombre, x, y } = columnas;
  const [este, norte] = [cifraEscrita(x), cifraEscrita(y)];
  if (este !== null && !y) return `Fila ${numero}: falta la Y.`;
  if (este === null || norte === null)
    return `Fila ${numero}: escriba el nombre, la X y la Y («1, 498567.4, 1618268.7»).`;
  const posible = [este, norte].every((cifra) => cifra >= CIFRAS.minima && cifra <= CIFRAS.maxima);
  if (!posible) return `Fila ${numero}: esas cifras no son coordenadas en metros.`;
  return { nombre: nombre || String(numero), x: este, y: norte };
}

function problemaDeCantidad(cuantas: number): string[] {
  if (cuantas > FILAS_DE_TABLA.maximo) return [`Son ${cuantas} filas y se admiten hasta ${FILAS_DE_TABLA.maximo}.`];
  if (cuantas < FILAS_DE_TABLA.minimo) return ['Escriba al menos 3 puntos para formar un terreno.'];
  return [];
}

/** Las líneas con algo escrito, sin el margen de tabuladores que traigan todas. */
function lineasDe(texto: string): string[] {
  let lineas = texto.split(/\r?\n/).filter((linea) => linea.trim());
  while (lineas.length > 0 && lineas.every((linea) => linea.startsWith('\t')))
    lineas = lineas.map((linea) => linea.slice(1));
  return lineas;
}

const CON_PUNTO_DECIMAL = /(^|[\s,;])-?\d+\.\d+($|[\s,;])/;

/** Una primera línea sin ninguna cifra es el encabezado y se salta. `volteadas` cambia X por Y. */
export function entenderTabla(texto: string, volteadas = false): TablaEntendida {
  const lineas = lineasDe(texto);
  const encabezado = lineas[0] && !/\d/.test(lineas[0]) ? encabezadoDe(lineas.shift()!) : null;
  if (lineas.length === 0) return { filas: [], problemas: [] };
  const tabla = { encabezado, conPunto: lineas.some((linea) => CON_PUNTO_DECIMAL.test(linea)) };
  const leidas = lineas.map((linea, i) => filaDe(linea, i + 1, tabla));
  const filas = leidas
    .filter((fila): fila is FilaEntendida => typeof fila !== 'string')
    .map((fila) => (volteadas ? { ...fila, x: fila.y, y: fila.x } : fila));
  const malas = leidas.filter((fila): fila is string => typeof fila === 'string');
  return { filas, problemas: malas.length > 0 ? malas.slice(0, 5) : problemaDeCantidad(filas.length) };
}
