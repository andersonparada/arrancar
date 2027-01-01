import PDFDocument from 'pdfkit';
import { Semaforo } from '../../../core/compartido/infraestructura/semaforo.js';
import { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { textoParaElPdf } from '../../../core/impresion/pdf/texto-para-el-pdf.js';
import type { PapelDeOrden } from '../../aplicacion/dto/papel.dto.js';
import type { GeneradorDePdfDeOrden } from '../../aplicacion/puertos/envio.js';
import { numeroDeOrden } from '../../dominio/texto-de-la-orden.js';
import { HojaDeLaOrden } from './hoja-de-la-orden.js';

function documentoNuevo({ empresa, orden }: PapelDeOrden): PDFKit.PDFDocument {
  return new PDFDocument({
    size: [612, 792],
    margins: { top: 0, left: 0, bottom: 0, right: 0 },
    autoFirstPage: false,
    info: {
      Title: `Orden de compra ${numeroDeOrden(orden)}`,
      Author: textoParaElPdf(empresa.nombre, 100),
      Creator: 'Arrancar',
      Producer: 'Arrancar',
    },
  });
}

/** La orden en PDF, de a una generación por vez y en memoria. Sin enlaces, imágenes ni archivos incrustados. */
export class GeneradorPdfkitDeOrden implements GeneradorDePdfDeOrden {
  private readonly turno = new Semaforo(1);

  generar(papel: PapelDeOrden): Promise<Buffer> {
    return this.turno.ejecutar(() => this.escribir(papel));
  }

  private escribir(papel: PapelDeOrden): Promise<Buffer> {
    const doc = documentoNuevo(papel);
    const trozos: Buffer[] = [];
    return new Promise<Buffer>((resolver, rechazar) => {
      doc.on('data', (trozo: Buffer) => trozos.push(trozo));
      doc.on('end', () => resolver(Buffer.concat(trozos)));
      doc.on('error', rechazar);
      try {
        new HojaDeLaOrden(new PincelDelPdf(doc), papel).dibujar();
        doc.end();
      } catch (error) {
        rechazar(error);
      }
    });
  }
}
