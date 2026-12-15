import PDFDocument from 'pdfkit';
import { Semaforo } from '../../../core/compartido/infraestructura/semaforo.js';
import { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { textoParaElPdf } from '../../../core/impresion/pdf/texto-para-el-pdf.js';
import type { DatosDelPdfDeRecibos } from '../../aplicacion/dto/impresion.dto.js';
import { armarBoleta } from '../../aplicacion/impresion/boleta-de-pago.js';
import type { GeneradorDePdfDeRecibos } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { ColaDeRecibosLlena } from '../../dominio/errores-de-impresion.js';
import { HojaDeBoleta, TAMANO_DE_BOLETA } from './hoja-de-boleta.js';

/** Cuántos PDF pueden esperar su turno (sin contar el que se dibuja); los demás se rechazan. */
export const MAXIMO_EN_FILA = 8;

const ROTULOS = ['Original', 'Copia de la empresa'] as const;

function documentoNuevo({ empresa, planilla }: DatosDelPdfDeRecibos): PDFKit.PDFDocument {
  return new PDFDocument({
    size: TAMANO_DE_BOLETA,
    margins: { top: 0, left: 0, bottom: 0, right: 0 },
    autoFirstPage: false,
    info: {
      Title: `Recibos de la planilla ${planilla.numero}-${planilla.anio}`,
      Author: textoParaElPdf(empresa.nombre, 100),
      Subject: 'Recibos de pago (no son un documento tributario)',
      Creator: 'Arrancar',
      Producer: 'Arrancar',
    },
  });
}

function dibujar(doc: PDFKit.PDFDocument, datos: DatosDelPdfDeRecibos): void {
  const pincel = new PincelDelPdf(doc);
  const { empresa, planilla, politica } = datos;
  const vistaPrevia = planilla.estado === 'borrador' || planilla.estado === 'calculada';
  for (const recibo of datos.recibos) {
    const boleta = armarBoleta(recibo, { mostrarAportesPatronales: politica.mostrarAportesPatronales });
    for (const rotulo of ROTULOS.slice(0, politica.copias)) {
      new HojaDeBoleta(pincel, {
        empresa,
        planilla,
        boleta,
        rotulo,
        leyenda: politica.leyendaDeConformidad,
        vistaPrevia,
      }).dibujar();
    }
  }
}

/**
 * Los recibos en PDF con pdfkit y la fuente Noto Sans del repositorio. Se dibujan de una vez en memoria y de a una
 * generación por vez (mientras dibuja bloquea el proceso). No llevan enlaces, imágenes ni archivos incrustados.
 */
export class GeneradorPdfkitDeRecibos implements GeneradorDePdfDeRecibos {
  private readonly turno = new Semaforo(1);
  private pendientes = 0;

  constructor(private readonly maximoEnFila = MAXIMO_EN_FILA) {}

  async generar(datos: DatosDelPdfDeRecibos): Promise<Buffer> {
    if (this.pendientes > this.maximoEnFila) throw new ColaDeRecibosLlena();
    this.pendientes += 1;
    try {
      return await this.turno.ejecutar(() => this.escribir(datos));
    } finally {
      this.pendientes -= 1;
    }
  }

  private escribir(datos: DatosDelPdfDeRecibos): Promise<Buffer> {
    const doc = documentoNuevo(datos);
    const trozos: Buffer[] = [];
    return new Promise<Buffer>((resolver, rechazar) => {
      doc.on('data', (trozo: Buffer) => trozos.push(trozo));
      doc.on('end', () => resolver(Buffer.concat(trozos)));
      doc.on('error', rechazar);
      try {
        dibujar(doc, datos);
        doc.end();
      } catch (error) {
        rechazar(error);
      }
    });
  }
}
