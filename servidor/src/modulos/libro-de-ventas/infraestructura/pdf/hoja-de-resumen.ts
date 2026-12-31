import { MARGEN } from '../../../core/impresion/pdf/hoja-con-folio.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import type { DatosDelPdfDelLibro } from '../../aplicacion/puertos/puertos-del-libro.js';
import { COLUMNAS_DEL_LIBRO, esCampoDeTexto } from '../../dominio/libro/columnas-del-libro.js';
import type { ColumnaDeDinero } from '../../dominio/libro/fila-del-libro.js';

interface LineaDeResumen {
  etiqueta: string;
  valor?: string;
  titulo?: boolean;
}

const ALTO_DE_LINEA = 12;
const ANCHO_DE_BLOQUE = 400;
const SEGUNDO_BLOQUE = MARGEN + 450;
/** El título va debajo del «Período» del encabezado, que termina hacia los 85 puntos. */
const Y_DEL_TITULO = 92;
const Y_DE_LOS_BLOQUES = Y_DEL_TITULO + 20;

const titulo = (etiqueta: string): LineaDeResumen => ({ etiqueta, titulo: true });

function bloqueIzquierdo({ resumen, tipoDeLibro }: DatosDelPdfDelLibro): LineaDeResumen[] {
  const montos = COLUMNAS_DEL_LIBRO[tipoDeLibro].filter((c) => !esCampoDeTexto(c.campo));
  return [
    titulo('Totales del período'),
    ...montos.map((c) => ({ etiqueta: c.titulo, valor: montoParaElPdf(resumen.totales[c.campo as ColumnaDeDinero]) })),
    titulo('Para la declaración'),
    { etiqueta: 'Débito fiscal del período', valor: montoParaElPdf(resumen.debitoFiscalDelPeriodo) },
    { etiqueta: 'Cantidad de operaciones', valor: String(resumen.cantidadDeOperaciones) },
    { etiqueta: 'Monto de las operaciones', valor: montoParaElPdf(resumen.montoDeOperaciones) },
    { etiqueta: 'Documentos anulados por el emisor', valor: String(resumen.anulados) },
  ];
}

/** El bloque derecho de la hoja de resumen (visible para las pruebas). */
export function bloqueDerecho({ resumen }: DatosDelPdfDelLibro): LineaDeResumen[] {
  return [
    titulo('Documentos por tipo (cantidad y total)'),
    ...resumen.porTipoDte.map((g) => ({
      etiqueta: `${g.tipoDte ?? 'Sin tipo'}  (${g.cantidad})`,
      valor: montoParaElPdf(g.total),
    })),
    titulo('Las notas de abono van en el anexo y no suman a los totales.'),
    titulo('La factura especial no lleva débito: el comprador retiene todo el IVA.'),
  ];
}

function dibujarBloque(pincel: PincelDelPdf, lineas: LineaDeResumen[], x: number): void {
  lineas.forEach((linea, indice) => {
    const y = Y_DE_LOS_BLOQUES + indice * ALTO_DE_LINEA;
    const negrita = linea.titulo === true;
    const caja = { x, y, ancho: ANCHO_DE_BLOQUE };
    pincel.texto(linea.etiqueta, caja, { tamano: 7.5, negrita, maximo: 120 });
    if (linea.valor) pincel.texto(linea.valor, caja, { tamano: 7.5, alinear: 'right', numero: true });
  });
}

/** La hoja final del libro: el resumen mensual. */
export function dibujarHojaDeResumen(pincel: PincelDelPdf, datos: DatosDelPdfDelLibro): void {
  pincel.texto('Resumen mensual', { x: MARGEN, y: Y_DEL_TITULO, ancho: 400 }, { tamano: 9, negrita: true });
  dibujarBloque(pincel, bloqueIzquierdo(datos), MARGEN);
  dibujarBloque(pincel, bloqueDerecho(datos), SEGUNDO_BLOQUE);
  dibujarDeOtroMes(pincel, datos);
}

/** Debajo de los dos bloques, cada línea a todo el ancho. */
function dibujarDeOtroMes(pincel: PincelDelPdf, datos: DatosDelPdfDelLibro): void {
  if (datos.deOtroMes.length === 0) return;
  const renglones = Math.max(bloqueIzquierdo(datos).length, bloqueDerecho(datos).length) + 1;
  const inicio = Y_DE_LOS_BLOQUES + renglones * ALTO_DE_LINEA;
  const lineas = ['Facturas de otro mes (fuera de los totales)', ...datos.deOtroMes];
  lineas.forEach((linea, indice) => {
    const caja = { x: MARGEN, y: inicio + indice * ALTO_DE_LINEA, ancho: ANCHO_DE_BLOQUE * 2 };
    pincel.texto(linea, caja, { tamano: 7.5, negrita: indice === 0, maximo: 320 });
  });
}
