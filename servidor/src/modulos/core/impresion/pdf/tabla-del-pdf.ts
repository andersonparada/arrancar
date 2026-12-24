import { ANCHO_UTIL, MARGEN } from './hoja-con-folio.js';
import { montoParaElPdf } from './monto-del-pdf.js';
import type { PaginaConSubtotales } from './paginacion-con-subtotales.js';
import type { Estilo, PincelDelPdf } from './pincel-del-pdf.js';

const ALTO_DE_FILA = 12;
/** Lo que se le suma a una fila que lleva un dato en dos renglones. */
const ALTO_DEL_SEGUNDO_RENGLON = 6;
/** Hasta aquí puede bajar la línea del total sin tocar la nota ni el pie de la hoja. */
const FONDO_DE_LA_TABLA = 553;
const ALTO_DEL_ENCABEZADO = 28;
const TAMANO = 6.5;
const PRIMERA_FILA = 124 + ALTO_DE_FILA;
const ULTIMA_LINEA = 124 + ALTO_DE_FILA * 34;

/**
 * Una columna de la tabla de un libro, ya con su lugar en la hoja. `texto` (columna de texto) o `monto` (centavos)
 * dicen de dónde sale lo que se dibuja; la columna `etiqueta` lleva «Vienen», «Van» y «Total del período».
 * `monto` también lee los subtotales, por eso las filas son un caso de los montos (`F extends M`).
 */
export interface ColumnaDeTabla<F extends M, M> {
  titulo: string;
  x: number;
  ancho: number;
  etiqueta?: boolean;
  alinear?: 'left' | 'right';
  maximo?: number;
  /** El dato sale entero: nunca se recorta con «…». */
  completo?: boolean;
  texto?: (fila: F) => string;
  monto?: (origen: M) => number;
}

/** Los títulos de las columnas, que son del programa. */
export function dibujarEncabezadoDeLaTabla<F extends M, M>(
  pincel: PincelDelPdf,
  columnas: ColumnaDeTabla<F, M>[],
): void {
  for (const c of columnas) {
    pincel.titulo(c.titulo, { x: c.x + 1, y: 92, ancho: c.ancho - 2, alto: ALTO_DEL_ENCABEZADO }, 5.5);
  }
  pincel.linea({ x: MARGEN, y: 92 + ALTO_DEL_ENCABEZADO + 2 }, ANCHO_UTIL, 0.6);
}

function estiloDeTexto<F extends M, M>(columna: ColumnaDeTabla<F, M>, tamano: number): Estilo {
  const { alinear = 'left', maximo, completo } = columna;
  return { tamano, alinear, ...(maximo ? { maximo } : {}), ...(completo ? { completo: true } : {}) };
}

/** El alto que pide una fila según los renglones de sus datos. */
function altoDeFila<F extends M, M>(pincel: PincelDelPdf, columnas: ColumnaDeTabla<F, M>[], fila: F): number {
  const partida = columnas.some(
    (c) => c.completo && c.texto && pincel.renglones(c.texto(fila), c.ancho - 2, estiloDeTexto(c, TAMANO)).length > 1,
  );
  return partida ? ALTO_DE_FILA + ALTO_DEL_SEGUNDO_RENGLON : ALTO_DE_FILA;
}

/** Dónde va una fila. `escala` es menor que 1 solo si, con tantas filas de dos renglones, la hoja no alcanza. */
interface LugarDeFila<F> {
  fila: F;
  y: number;
  alto: number;
  escala: number;
}

function dibujarFila<F extends M, M>(
  pincel: PincelDelPdf,
  columnas: ColumnaDeTabla<F, M>[],
  { fila, y, alto, escala }: LugarDeFila<F>,
): void {
  const tamano = TAMANO * escala;
  for (const c of columnas) {
    const caja = { x: c.x + 1, y, ancho: c.ancho - 2 };
    if (c.texto) pincel.texto(c.texto(fila), caja, estiloDeTexto(c, tamano));
    else if (c.monto && c.monto(fila) !== 0) {
      pincel.texto(montoParaElPdf(c.monto(fila)), caja, { tamano, alinear: 'right', numero: true });
    }
  }
  pincel.linea({ x: MARGEN, y: y + alto - 1.5 * escala }, ANCHO_UTIL, 0.15);
}

/** Coloca las filas una debajo de otra, sin cambiar cuántas lleva la hoja; devuelve dónde termina la última. */
function dibujarFilas<F extends M, M>(pincel: PincelDelPdf, columnas: ColumnaDeTabla<F, M>[], filas: F[]): number {
  const altos = filas.map((fila) => altoDeFila(pincel, columnas, fila));
  const necesario = altos.reduce((suma, alto) => suma + alto, 0);
  const escala = Math.min(1, (FONDO_DE_LA_TABLA - PRIMERA_FILA) / Math.max(necesario, 1));
  return filas.reduce((y, fila, indice) => {
    const alto = altos[indice]! * escala;
    dibujarFila(pincel, columnas, { fila, y, alto, escala });
    return y + alto;
  }, PRIMERA_FILA);
}

/** Una línea de subtotal («Vienen», «Van» o «Total del período»): la etiqueta junto al nombre y los montos en su columna. */
function dibujarSubtotal<F extends M, M>(
  pincel: PincelDelPdf,
  columnas: ColumnaDeTabla<F, M>[],
  { montos, y, etiqueta }: { montos: M; y: number; etiqueta: string },
): void {
  for (const c of columnas) {
    const caja = { x: c.x + 1, y, ancho: c.ancho - 2 };
    if (c.etiqueta) pincel.texto(etiqueta, caja, { tamano: TAMANO, negrita: true, alinear: 'right' });
    else if (c.monto) {
      pincel.texto(montoParaElPdf(c.monto(montos)), caja, {
        tamano: TAMANO,
        negrita: true,
        alinear: 'right',
        numero: true,
      });
    }
  }
}

/** Las filas de una hoja entre su «Vienen» (arriba) y su «Van» o «Total del período» (abajo). */
export function dibujarFilasDeLaHoja<F extends M, M>(
  pincel: PincelDelPdf,
  columnas: ColumnaDeTabla<F, M>[],
  pagina: PaginaConSubtotales<F, M>,
): void {
  if (pagina.vienen) {
    dibujarSubtotal<F, M>(pincel, columnas, {
      montos: pagina.vienen,
      y: PRIMERA_FILA - ALTO_DE_FILA,
      etiqueta: 'Vienen',
    });
  }
  const fin = dibujarFilas(pincel, columnas, pagina.filas);
  const etiqueta = pagina.esUltima ? 'Total del período' : 'Van';
  dibujarSubtotal<F, M>(pincel, columnas, { montos: pagina.acumulado, y: Math.max(ULTIMA_LINEA, fin), etiqueta });
}
