import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import type { ConstanciaDeVacaciones } from '../../aplicacion/dto/constancia-de-vacaciones.dto.js';
import type { EmpresaParaImprimir } from '../../aplicacion/dto/impresion.dto.js';
import { nitConGuion } from '../../aplicacion/impresion/marcas-del-impreso.js';
import { armarConstanciaDeVacaciones } from '../../aplicacion/impresion/texto-de-la-constancia-de-vacaciones.js';
import { dibujarNotasYFirma } from './pie-de-la-boleta.js';
import { escribirRenglones } from './renglones-del-pdf.js';

const MARGEN = 40;
const ANCHO = 612 - 2 * MARGEN;
const COLUMNA_DEL_VALOR = 170;
const RENGLON = 14;

export interface DatosDeLaHojaDeVacaciones {
  empresa: EmpresaParaImprimir;
  constancia: ConstanciaDeVacaciones;
  rotulo: string;
}

/** El patrono, el título y de qué copia se trata; devuelve dónde sigue la hoja. */
function encabezado(pincel: PincelDelPdf, { empresa, constancia, rotulo }: DatosDeLaHojaDeVacaciones): number {
  const estilo = { tamano: 12, negrita: true };
  const nombres = pincel.parrafo(empresa.nombre, ANCHO, estilo);
  escribirRenglones(pincel, nombres, { x: MARGEN, y: MARGEN, ancho: ANCHO, estilo, paso: 15 });
  let y = MARGEN + 15 * nombres.length + 2;
  const nit = empresa.nit === null ? 'sin NIT' : nitConGuion(empresa.nit);
  const planilla = constancia.planilla;
  const numero = planilla ? ` · Planilla ${numeroConAnio(planilla.numero, planilla.anio)}` : '';
  pincel.texto(`NIT: ${nit}${numero}`, { x: MARGEN, y, ancho: ANCHO }, { tamano: 8 });
  y += 22;
  pincel.texto('CONSTANCIA DE VACACIONES', { x: MARGEN, y, ancho: ANCHO }, { tamano: 14, negrita: true });
  y += 22;
  pincel.texto(rotulo, { x: MARGEN, y, ancho: ANCHO }, { tamano: 8, negrita: true, maximo: 120 });
  y += 14;
  pincel.linea({ x: MARGEN, y }, ANCHO, 1);
  return y + 14;
}

/** Una hoja de la constancia: los datos del goce, la nota y el lugar para la firma o la huella. */
export function dibujarHojaDeVacaciones(pincel: PincelDelPdf, datos: DatosDeLaHojaDeVacaciones): void {
  pincel.documento.addPage();
  const { filas, notas, leyenda } = armarConstanciaDeVacaciones(datos.constancia);
  let y = encabezado(pincel, datos);
  const estilo = { tamano: 11 };
  const ancho = ANCHO - COLUMNA_DEL_VALOR;
  for (const { rotulo, valor } of filas) {
    pincel.texto(rotulo, { x: MARGEN, y, ancho: COLUMNA_DEL_VALOR - 8 }, { tamano: 10, negrita: true });
    const renglones = pincel.parrafo(valor, ancho, estilo);
    escribirRenglones(pincel, renglones, { x: MARGEN + COLUMNA_DEL_VALOR, y, ancho, estilo, paso: RENGLON });
    y += RENGLON * renglones.length + 6;
  }
  // La hoja siempre cabe en una página: nueve datos, una nota y la firma.
  dibujarNotasYFirma({ notas, leyenda, ancho: ANCHO }, { pincel, margen: MARGEN, y: y + 10, asegurar: (_, en) => en });
}
