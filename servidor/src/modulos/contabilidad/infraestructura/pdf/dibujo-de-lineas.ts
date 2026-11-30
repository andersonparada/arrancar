import { ANCHO_UTIL, MARGEN } from '../../../core/impresion/pdf/hoja-con-folio.js';
import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import type { ColumnaImpresa, FilaImpresa, LineaDeHoja } from '../../dominio/impresion/documento-impreso.js';

const ALTO_DE_LINEA = 12;
const PRIMERA_LINEA = 104;
const TAMANO = 7;

interface ColumnaConLugar extends ColumnaImpresa {
  x: number;
  ancho: number;
}

/** Reparte el ancho útil de la hoja entre las columnas, en proporción a su peso. */
function conLugar(columnas: readonly ColumnaImpresa[]): ColumnaConLugar[] {
  const total = columnas.reduce((suma, c) => suma + c.peso, 0);
  let x = MARGEN;
  return columnas.map((columna) => {
    const ancho = (ANCHO_UTIL * columna.peso) / total;
    const conLugar = { ...columna, x, ancho };
    x += ancho;
    return conLugar;
  });
}

const estiloDeLaFila = (estilo: FilaImpresa['estilo']) => ({
  negrita: estilo === 'subtotal' || estilo === 'total',
  color: estilo === 'anulada' ? '#888888' : '#000000',
});

function dibujarCeldas(
  pincel: PincelDelPdf,
  datos: { columnas: readonly ColumnaImpresa[]; celdas: readonly string[]; y: number; estilo: FilaImpresa['estilo'] },
): void {
  const { negrita, color } = estiloDeLaFila(datos.estilo);
  conLugar(datos.columnas).forEach((columna, indice) => {
    const texto = datos.celdas[indice] ?? '';
    if (texto === '') return;
    const esNumero = columna.alinear === 'right';
    pincel.texto(
      texto,
      { x: columna.x + 1, y: datos.y, ancho: columna.ancho - 2 },
      { tamano: TAMANO, negrita, color, alinear: columna.alinear, numero: esNumero, maximo: 120 },
    );
  });
}

/** Una línea de la hoja: el título de una tabla, el encabezado de sus columnas o una fila. */
export function dibujarLinea(pincel: PincelDelPdf, linea: LineaDeHoja, indice: number): void {
  const y = PRIMERA_LINEA + indice * ALTO_DE_LINEA;
  if (linea.tipo === 'titulo') {
    pincel.texto(linea.texto, { x: MARGEN, y, ancho: ANCHO_UTIL }, { tamano: 9, negrita: true, maximo: 120 });
    return;
  }
  if (linea.tipo === 'encabezado') {
    dibujarCeldas(pincel, {
      columnas: linea.columnas,
      celdas: linea.columnas.map((c) => c.titulo),
      y,
      estilo: 'subtotal',
    });
    pincel.linea({ x: MARGEN, y: y + ALTO_DE_LINEA - 1.5 }, ANCHO_UTIL, 0.6);
    return;
  }
  if (linea.fila.estilo === 'total') pincel.linea({ x: MARGEN, y: y - 1.5 }, ANCHO_UTIL, 0.4);
  dibujarCeldas(pincel, { columnas: linea.columnas, celdas: linea.fila.celdas, y, estilo: linea.fila.estilo });
  pincel.linea({ x: MARGEN, y: y + ALTO_DE_LINEA - 1.5 }, ANCHO_UTIL, 0.15);
}
