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

/** Las líneas del documento, con el título y el encabezado de cada tabla. */
function lineasDelDocumento(documento: DocumentoImpreso): Array<{ linea: LineaDeHoja; bloque: BloqueImpreso }> {
  return documento.bloques.flatMap((bloque) => {
    const previas: LineaDeHoja[] = [];
    if (bloque.titulo) previas.push({ tipo: 'titulo', texto: bloque.titulo });
    previas.push({ tipo: 'encabezado', columnas: bloque.columnas });
    const filas = bloque.filas.map<LineaDeHoja>((fila) => ({ tipo: 'fila', columnas: bloque.columnas, fila }));
    return [...previas, ...filas].map((linea) => ({ linea, bloque }));
  });
}

/**
 * Reparte el documento en hojas de `LINEAS_POR_HOJA` líneas. Si una hoja empieza a media tabla repite el encabezado de
 * sus columnas. Función pura: cuántas hojas salen (y por lo tanto cuántos folios se gastan) solo depende de las
 * filas, nunca de lo que dicen. Un documento sin líneas tiene una hoja vacía.
 */
export function paginarDocumento(documento: DocumentoImpreso): HojaImpresa[] {
  const hojas: HojaImpresa[] = [{ lineas: [] }];
  for (const { linea, bloque } of lineasDelDocumento(documento)) {
    let actual = hojas[hojas.length - 1]!;
    if (actual.lineas.length >= LINEAS_POR_HOJA) {
      actual = { lineas: [] };
      hojas.push(actual);
      if (linea.tipo === 'fila') actual.lineas.push({ tipo: 'encabezado', columnas: bloque.columnas });
    }
    actual.lineas.push(linea);
  }
  return hojas;
}
