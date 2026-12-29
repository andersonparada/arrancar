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
  /** No puede quedar al pie de una hoja: es el título de lo que sigue. */
  conLaSiguiente?: boolean;
}

/** Una tabla del documento, con un título opcional (por ejemplo «Balance general»). */
export interface BloqueImpreso {
  titulo: string | null;
  columnas: ColumnaImpresa[];
  filas: FilaImpresa[];
  /** No se parte entre hojas y, si no cabe, se lleva las últimas filas de lo anterior para no quedar solo. */
  indivisible?: boolean;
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

/** Las filas que se lleva consigo un bloque indivisible que pasa de hoja. */
const FILAS_DE_ARRASTRE = 3;

const puedeCerrarLaHoja = (linea: LineaDeHoja): boolean => linea.tipo === 'fila' && !linea.fila.conLaSiguiente;

/** Dónde cortar la hoja para arrastrar sus últimas filas sin dejar en ella un título o encabezado suelto. */
function corteDeArrastre(lineas: readonly LineaDeHoja[]): number {
  let corte = lineas.length;
  while (lineas.length - corte < FILAS_DE_ARRASTRE && lineas[corte - 1]?.tipo === 'fila') corte--;
  while (corte > 0 && !puedeCerrarLaHoja(lineas[corte - 1]!)) corte--;
  return corte;
}

/** La hoja nueva de un bloque indivisible: arriba, las últimas filas de la tabla anterior con su encabezado. */
function hojaConArrastre(hojas: HojaImpresa[], anterior: BloqueImpreso): HojaImpresa {
  const { lineas } = hojas[hojas.length - 1]!;
  const corte = corteDeArrastre(lineas);
  const movidas = corte > 0 ? lineas.splice(corte) : [];
  const cabecera = movidas[0]?.tipo === 'fila' ? cabeceraDe(anterior, true) : [];
  const nueva: HojaImpresa = { lineas: [...cabecera, ...movidas] };
  hojas.push(nueva);
  return nueva;
}

function paginarIndivisible(hojas: HojaImpresa[], bloque: BloqueImpreso, anterior?: BloqueImpreso): void {
  const lineas: LineaDeHoja[] = [
    ...cabeceraDe(bloque, false),
    ...bloque.filas.map<LineaDeHoja>((fila) => ({ tipo: 'fila', columnas: bloque.columnas, fila })),
  ];
  const ultima = hojas[hojas.length - 1]!;
  const cabe = LINEAS_POR_HOJA - ultima.lineas.length >= lineas.length;
  const destino = cabe || !anterior ? hojaParaEmpezar(hojas, lineas.length) : hojaConArrastre(hojas, anterior);
  destino.lineas.push(...lineas);
}

/** Cuántas líneas van juntas desde una fila: ella y, si es un título, lo que le sigue. */
function lineasJuntas(filas: readonly FilaImpresa[], desde: number): number {
  let hasta = desde;
  while (filas[hasta]?.conLaSiguiente && hasta < filas.length - 1) hasta++;
  return filas.length === 0 ? 0 : hasta - desde + 1;
}

function paginarBloque(hojas: HojaImpresa[], bloque: BloqueImpreso): void {
  const cabecera = cabeceraDe(bloque, false);
  let actual = hojaParaEmpezar(hojas, cabecera.length + lineasJuntas(bloque.filas, 0));
  actual.lineas.push(...cabecera);
  bloque.filas.forEach((fila, indice) => {
    if (actual.lineas.length + lineasJuntas(bloque.filas, indice) > LINEAS_POR_HOJA) {
      actual = { lineas: cabeceraDe(bloque, true) };
      hojas.push(actual);
    }
    actual.lineas.push({ tipo: 'fila', columnas: bloque.columnas, fila });
  });
}

/**
 * Reparte el documento en hojas de `LINEAS_POR_HOJA` líneas. Los textos largos se parten en filas de continuación
 * antes de contar. Si una hoja sigue una tabla repite su título (con «(continúa)») y el encabezado de sus columnas, y
 * ninguna hoja termina en un título o encabezado sin filas debajo. Función pura: cuántas hojas salen (y por lo tanto
 * cuántos folios se gastan) solo depende de lo que hay, nunca del dibujo. Un documento sin líneas tiene una hoja vacía.
 */
export function paginarDocumento(documento: DocumentoImpreso): HojaImpresa[] {
  const hojas: HojaImpresa[] = [{ lineas: [] }];
  const bloques = documento.bloques.map(bloqueAjustadoAlAncho);
  bloques.forEach((bloque, i) => {
    if (bloque.indivisible) paginarIndivisible(hojas, bloque, bloques[i - 1]);
    else paginarBloque(hojas, bloque);
  });
  return hojas;
}
