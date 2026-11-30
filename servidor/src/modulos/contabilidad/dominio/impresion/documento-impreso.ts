import { bloqueAjustadoAlAncho, CARACTERES_POR_TITULO, partirTexto } from './texto-en-filas.js';

/** Cuántas líneas lleva cada hoja de un libro: constante del código, para saber cuántos folios gasta antes de dibujar. */
export const LINEAS_POR_HOJA = 32;

export interface ColumnaImpresa {
  titulo: string;
  /** Peso de la columna: el ancho de la hoja se reparte en proporción. */
  peso: number;
  alinear: 'left' | 'right';
}

export type EstiloDeFila = 'normal' | 'subtotal' | 'total' | 'anulada';

export interface FilaImpresa {
  celdas: string[];
  estilo: EstiloDeFila;
}

/** Una tabla del documento, con un título opcional (por ejemplo «Balance general»). */
export interface BloqueImpreso {
  titulo: string | null;
  columnas: ColumnaImpresa[];
  filas: FilaImpresa[];
}

/** Lo que se imprime en las hojas de un libro: tablas una tras otra, que fluyen de hoja en hoja. */
export interface DocumentoImpreso {
  /** Las líneas de texto bajo el nombre del libro (ejercicio, meses, marco…). */
  subtitulos: string[];
  bloques: BloqueImpreso[];
}

export type LineaDeHoja =
  | { tipo: 'titulo'; texto: string }
  | { tipo: 'encabezado'; columnas: ColumnaImpresa[] }
  | { tipo: 'fila'; columnas: ColumnaImpresa[]; fila: FilaImpresa };

export interface HojaImpresa {
  lineas: LineaDeHoja[];
}

function cabeceraDe(bloque: BloqueImpreso, continua: boolean): LineaDeHoja[] {
  const titulo = bloque.titulo ? (continua ? `${bloque.titulo} (continúa)` : bloque.titulo) : null;
  const titulos = titulo ? partirTexto(titulo, CARACTERES_POR_TITULO) : [];
  return [
    ...titulos.map<LineaDeHoja>((texto) => ({ tipo: 'titulo', texto })),
    { tipo: 'encabezado', columnas: bloque.columnas },
  ];
}

/** La hoja donde empieza una tabla: si no le caben su cabecera y una fila, empieza en una hoja nueva. */
function hojaParaEmpezar(hojas: HojaImpresa[], necesita: number): HojaImpresa {
  const ultima = hojas[hojas.length - 1]!;
  if (ultima.lineas.length === 0 || LINEAS_POR_HOJA - ultima.lineas.length >= necesita) return ultima;
  const nueva: HojaImpresa = { lineas: [] };
  hojas.push(nueva);
  return nueva;
}

function paginarBloque(hojas: HojaImpresa[], original: BloqueImpreso): void {
  const bloque = bloqueAjustadoAlAncho(original);
  const cabecera = cabeceraDe(bloque, false);
  let actual = hojaParaEmpezar(hojas, cabecera.length + (bloque.filas.length > 0 ? 1 : 0));
  actual.lineas.push(...cabecera);
  for (const fila of bloque.filas) {
    if (actual.lineas.length >= LINEAS_POR_HOJA) {
      actual = { lineas: cabeceraDe(bloque, true) };
      hojas.push(actual);
    }
    actual.lineas.push({ tipo: 'fila', columnas: bloque.columnas, fila });
  }
}

/**
 * Reparte el documento en hojas de `LINEAS_POR_HOJA` líneas. Los textos largos se parten en filas de continuación
 * antes de contar. Si una hoja sigue una tabla repite su título (con «(continúa)») y el encabezado de sus columnas, y
 * ninguna hoja termina en un título o encabezado sin filas debajo. Función pura: cuántas hojas salen (y por lo tanto
 * cuántos folios se gastan) solo depende de lo que hay, nunca del dibujo. Un documento sin líneas tiene una hoja vacía.
 */
export function paginarDocumento(documento: DocumentoImpreso): HojaImpresa[] {
  const hojas: HojaImpresa[] = [{ lineas: [] }];
  documento.bloques.forEach((bloque) => paginarBloque(hojas, bloque));
  return hojas;
}
