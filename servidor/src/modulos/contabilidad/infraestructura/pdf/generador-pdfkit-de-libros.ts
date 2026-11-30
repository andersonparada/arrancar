import PDFDocument from 'pdfkit';
import { Semaforo } from '../../../core/compartido/infraestructura/semaforo.js';
import {
  ANCHO_UTIL,
  MARGEN,
  TAMANO_DE_HOJA,
  dibujarPieDeHoja,
  hojaConFolio,
  type HojaConFolio,
} from '../../../core/impresion/pdf/hoja-con-folio.js';
import { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { textoParaElPdf } from '../../../core/impresion/pdf/texto-para-el-pdf.js';
import type {
  DatosDelPdfDeLibro,
  GeneradorDePdfDeLibros,
  SelloDelPdf,
} from '../../aplicacion/puertos/puertos-de-impresion.js';
import { dibujarLinea } from './dibujo-de-lineas.js';

const ROJO = '#B00020';

/** Lo que dice el sello arriba a la derecha de cada hoja. */
function textoDelSello(sello: SelloDelPdf, hoja: HojaConFolio): { texto: string; color: string } {
  if (sello.tipo === 'folio') return { texto: `Folio ${sello.primerFolio + hoja.numero - 1}`, color: '#000000' };
  if (sello.tipo === 'copia') return { texto: 'COPIA — sin validez de folio', color: ROJO };
  if (sello.tipo === 'anexo') return { texto: `ANEXO — sin folios (folios ${sello.folios})`, color: '#444444' };
  return { texto: 'CONSTANCIA DE ANULACIÓN — sin folio', color: ROJO };
}

function dibujarEncabezado(pincel: PincelDelPdf, datos: DatosDelPdfDeLibro, hoja: HojaConFolio): void {
  const { empresa, titulo, subtitulos, resolucion, sello } = datos;
  pincel.texto(empresa.nombre, { x: MARGEN, y: 30, ancho: 600 }, { tamano: 11, negrita: true, maximo: 100 });
  pincel.texto(`NIT: ${empresa.nit ?? 'sin NIT'}`, { x: MARGEN, y: 46, ancho: 600 }, { tamano: 8, maximo: 40 });
  pincel.texto(titulo, { x: MARGEN, y: 58, ancho: 600 }, { tamano: 10, negrita: true, maximo: 100 });
  subtitulos.slice(0, 2).forEach((texto, indice) => {
    pincel.texto(texto, { x: MARGEN, y: 72 + indice * 10, ancho: 600 }, { tamano: 8, maximo: 150 });
  });
  const { texto, color } = textoDelSello(sello, hoja);
  const derecha = { x: MARGEN + ANCHO_UTIL - 300, ancho: 300 };
  pincel.texto(texto, { ...derecha, y: 30 }, { tamano: 12, negrita: true, alinear: 'right', color });
  if (resolucion) {
    const rotulo = `Resolución de habilitación: ${resolucion}`;
    pincel.texto(rotulo, { ...derecha, y: 46 }, { tamano: 8, alinear: 'right', maximo: 90 });
  }
}

function dibujarHoja(pincel: PincelDelPdf, datos: DatosDelPdfDeLibro, hoja: HojaConFolio): void {
  pincel.documento.addPage();
  dibujarEncabezado(pincel, datos, hoja);
  datos.hojas[hoja.numero - 1]?.lineas.forEach((linea, indice) => dibujarLinea(pincel, linea, indice));
  if (datos.leyenda) {
    pincel.texto(
      datos.leyenda,
      { x: MARGEN, y: 568, ancho: ANCHO_UTIL },
      { tamano: 8, negrita: true, alinear: 'center', color: ROJO, maximo: 200 },
    );
  }
  dibujarPieDeHoja(pincel, hoja);
}

function documentoNuevo(datos: DatosDelPdfDeLibro): PDFKit.PDFDocument {
  return new PDFDocument({
    size: TAMANO_DE_HOJA,
    margins: { top: 0, left: 0, bottom: 0, right: 0 },
    autoFirstPage: false,
    info: {
      Title: textoParaElPdf(datos.titulo, 100),
      Author: textoParaElPdf(datos.empresa.nombre, 100),
      Subject: 'Libros contables',
      Creator: 'Arrancar',
      Producer: 'Arrancar',
    },
  });
}

/**
 * El PDF de un libro contable con pdfkit y la fuente Noto Sans del repositorio. Se dibuja de una vez en memoria y de a
 * una generación por vez: mientras dibuja bloquea el proceso, así que las demás esperan su turno.
 */
export class GeneradorPdfkitDeLibros implements GeneradorDePdfDeLibros {
  private readonly turno = new Semaforo(1);

  generar(datos: DatosDelPdfDeLibro): Promise<Buffer> {
    return this.turno.ejecutar(() => this.dibujar(datos));
  }

  private dibujar(datos: DatosDelPdfDeLibro): Promise<Buffer> {
    const doc = documentoNuevo(datos);
    const trozos: Buffer[] = [];
    return new Promise<Buffer>((resolver, rechazar) => {
      doc.on('data', (trozo: Buffer) => trozos.push(trozo));
      doc.on('end', () => resolver(Buffer.concat(trozos)));
      doc.on('error', rechazar);
      try {
        const pincel = new PincelDelPdf(doc);
        datos.hojas.forEach((_, indice) => dibujarHoja(pincel, datos, hojaConFolio(indice, datos.hojas.length, null)));
        doc.end();
      } catch (error) {
        rechazar(error);
      }
    });
  }
}
