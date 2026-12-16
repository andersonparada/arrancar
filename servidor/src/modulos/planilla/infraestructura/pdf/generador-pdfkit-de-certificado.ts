import PDFDocument from 'pdfkit';
import { Semaforo } from '../../../core/compartido/infraestructura/semaforo.js';
import { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { textoParaElPdf } from '../../../core/impresion/pdf/texto-para-el-pdf.js';
import type { DatosDelPdfDeCertificado } from '../../aplicacion/dto/certificado.dto.js';
import type { GeneradorDePdfDeCertificado } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { ColaDeRecibosLlena } from '../../dominio/errores-de-impresion.js';
import { HojaDelCertificado } from './hoja-del-certificado.js';
import { MAXIMO_EN_FILA } from './generador-pdfkit-de-recibos.js';

function documentoNuevo(datos: DatosDelPdfDeCertificado): PDFKit.PDFDocument {
  return new PDFDocument({
    size: [612, 792],
    margins: { top: 0, left: 0, bottom: 0, right: 0 },
    autoFirstPage: false,
    info: {
      Title: 'Certificado de trabajo',
      Author: textoParaElPdf(datos.empresa.nombre, 100),
      Subject: 'Certificado de trabajo (Código de Trabajo, art. 87)',
      Creator: 'Arrancar',
      Producer: 'Arrancar',
    },
  });
}

/**
 * El certificado de trabajo en PDF con pdfkit y la fuente Noto Sans del repositorio, de a una generación por vez y en
 * memoria, como los recibos. No lleva enlaces, imágenes ni archivos incrustados.
 */
export class GeneradorPdfkitDeCertificado implements GeneradorDePdfDeCertificado {
  private readonly turno = new Semaforo(1);
  private pendientes = 0;

  constructor(private readonly maximoEnFila = MAXIMO_EN_FILA) {}

  async generar(datos: DatosDelPdfDeCertificado): Promise<Buffer> {
    if (this.pendientes > this.maximoEnFila) throw new ColaDeRecibosLlena();
    this.pendientes += 1;
    try {
      return await this.turno.ejecutar(() => this.escribir(datos));
    } finally {
      this.pendientes -= 1;
    }
  }

  private escribir(datos: DatosDelPdfDeCertificado): Promise<Buffer> {
    const doc = documentoNuevo(datos);
    const trozos: Buffer[] = [];
    return new Promise<Buffer>((resolver, rechazar) => {
      doc.on('data', (trozo: Buffer) => trozos.push(trozo));
      doc.on('end', () => resolver(Buffer.concat(trozos)));
      doc.on('error', rechazar);
      try {
        new HojaDelCertificado(new PincelDelPdf(doc), datos).dibujar();
        doc.end();
      } catch (error) {
        rechazar(error);
      }
    });
  }
}
