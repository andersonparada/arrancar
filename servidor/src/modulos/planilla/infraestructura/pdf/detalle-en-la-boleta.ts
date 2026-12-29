import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import type { FilaTrabajada, LoTrabajado } from '../../aplicacion/impresion/detalle-de-lo-trabajado.js';
import { escribirRenglones } from './renglones-del-pdf.js';

/** La hoja donde se dibuja: `asegurar` pasa a otra página si no cabe el alto y dice dónde seguir. */
export interface HojaEnCurso {
  pincel: PincelDelPdf;
  margen: number;
  y: number;
  asegurar(alto: number, y: number): number;
}

const ALTO = 11;
/** Cuántos caracteres de nombres de labor caben en su columna antes de seguir abajo. */
const LARGO_DE_LAS_LABORES = 45;

const COLUMNAS = [
  { titulo: 'Fecha', x: 0, ancho: 56, derecha: false },
  { titulo: 'Labor', x: 60, ancho: 188, derecha: false },
  { titulo: 'Se paga por', x: 250, ancho: 80, derecha: false },
  { titulo: 'Cantidad', x: 332, ancho: 52, derecha: true },
  { titulo: 'Precio', x: 388, ancho: 64, derecha: true },
  { titulo: 'Importe', x: 456, ancho: 76, derecha: true },
] as const;

/** Junta los nombres sin repartir el dinero entre ellos; si no caben en un renglón, siguen en el de abajo. */
export function renglonesDeLabores(labores: readonly string[], largo = LARGO_DE_LAS_LABORES): string[] {
  const renglones: string[] = [];
  labores.forEach((labor, i) => {
    const trozo = i === labores.length - 1 ? labor : `${labor}${i === labores.length - 2 ? ' y' : ','}`;
    const junto = `${renglones.at(-1) ?? ''} ${trozo}`.trim();
    if (renglones.length > 0 && junto.length <= largo) renglones[renglones.length - 1] = junto;
    else renglones.push(trozo);
  });
  return renglones.length > 0 ? renglones : [''];
}

interface Renglon {
  y: number;
  textos: readonly string[];
  negrita?: boolean;
}

function celdas(hoja: HojaEnCurso, { y, textos, negrita = false }: Renglon): void {
  COLUMNAS.forEach(({ x, ancho, derecha }, i) => {
    const estilo = { tamano: 8, negrita, maximo: 60, alinear: derecha ? ('right' as const) : ('left' as const) };
    hoja.pincel.texto(textos[i] ?? '', { x: hoja.margen + x, y, ancho }, estilo);
  });
}

function dibujarFila(fila: FilaTrabajada, hoja: HojaEnCurso, desde: number): number {
  const [primero, ...resto] = renglonesDeLabores(fila.labores);
  const y = hoja.asegurar(ALTO * (resto.length + 1), desde);
  const { fecha, sePagaPor, cantidad, precio, importe } = fila;
  celdas(hoja, { y, textos: [fecha, primero!, sePagaPor, cantidad, precio, importe] });
  resto.forEach((labores, i) => celdas(hoja, { y: y + ALTO * (i + 1), textos: ['', labores] }));
  return y + ALTO * (resto.length + 1);
}

/** El título, las columnas, una fila por novedad y los días cortados. Devuelve dónde sigue la hoja. */
export function dibujarLoTrabajado({ filas, notas }: LoTrabajado, hoja: HojaEnCurso): number {
  let y = hoja.asegurar(ALTO * 4, hoja.y);
  const titulo = { x: hoja.margen, y, ancho: 300 };
  hoja.pincel.texto('Detalle de lo trabajado', titulo, { tamano: 9, negrita: true, color: '#333333' });
  const columnas = COLUMNAS.map((columna) => columna.titulo);
  celdas(hoja, { y: y + ALTO + 1, textos: columnas, negrita: true });
  y += ALTO * 2 + 2;
  for (const fila of filas) y = dibujarFila(fila, hoja, y);
  const estilo = { tamano: 8, color: '#444444' };
  for (const nota of notas) {
    const renglones = hoja.pincel.parrafo(nota, 532, estilo);
    y = hoja.asegurar(ALTO * renglones.length, y);
    escribirRenglones(hoja.pincel, renglones, { x: hoja.margen, y, ancho: 532, estilo, paso: ALTO });
    y += ALTO * renglones.length;
  }
  return y + 6;
}
