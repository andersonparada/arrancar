import type { HojaEnCurso } from './detalle-en-la-boleta.js';
import { escribirRenglones } from './renglones-del-pdf.js';

const RENGLON_DE_NOTA = 10;
const RENGLON_DE_LEYENDA = 11;
/** El alto de la firma con una leyenda de un renglón, y dónde quedan sus líneas bajo la leyenda. */
const ALTO_DE_LA_FIRMA = 90;
const ESPACIO_PARA_FIRMAR = 52;

interface Pie {
  notas: readonly string[];
  leyenda: string;
  ancho: number;
}

function dibujarNota(nota: string, ancho: number, hoja: HojaEnCurso): number {
  const estilo = { tamano: 8, color: '#444444' };
  const renglones = hoja.pincel.parrafo(nota, ancho, estilo);
  const alto = RENGLON_DE_NOTA * (renglones.length - 1);
  const y = hoja.asegurar(14 + alto, hoja.y);
  escribirRenglones(hoja.pincel, renglones, { x: hoja.margen, y, ancho, estilo, paso: RENGLON_DE_NOTA });
  return y + 12 + alto;
}

/** La leyenda y la firma van siempre en la misma página: se firma lo que se está leyendo. */
function dibujarFirma({ leyenda, ancho }: Pie, hoja: HojaEnCurso): number {
  const { pincel, margen } = hoja;
  const estilo = { tamano: 8 };
  const renglones = pincel.parrafo(leyenda, ancho, estilo);
  const extra = RENGLON_DE_LEYENDA * Math.max(renglones.length - 1, 0);
  const inicio = hoja.asegurar(ALTO_DE_LA_FIRMA + extra, hoja.y) + 20;
  escribirRenglones(pincel, renglones, { x: margen, y: inicio, ancho, estilo, paso: RENGLON_DE_LEYENDA });
  const y = inicio + ESPACIO_PARA_FIRMAR + extra;
  pincel.linea({ x: margen, y }, 220, 0.6);
  pincel.linea({ x: margen + 300, y }, 130, 0.6);
  pincel.texto('Firma o huella del trabajador', { x: margen, y: y + 3, ancho: 220 }, estilo);
  pincel.texto('Fecha', { x: margen + 300, y: y + 3, ancho: 130 }, estilo);
  return y + 20;
}

/** Las notas de la boleta, cada una entera, y al final la leyenda con su firma. Devuelve dónde quedó la hoja. */
export function dibujarNotasYFirma(pie: Pie, hoja: HojaEnCurso): number {
  for (const nota of pie.notas) hoja.y = dibujarNota(nota, pie.ancho, hoja);
  return dibujarFirma(pie, hoja);
}
