import PDFDocument from 'pdfkit';
import { Semaforo } from '../../../core/compartido/infraestructura/semaforo.js';
import { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { textoParaElPdf } from '../../../core/impresion/pdf/texto-para-el-pdf.js';
import type { DatosDelPdfDeVacaciones } from '../../aplicacion/dto/constancia-de-vacaciones.dto.js';
import type { GeneradorDePdfDeConstanciaDeVacaciones } from '../../aplicacion/puertos/puertos-de-constancia-de-vacaciones.js';
import { ColaDeRecibosLlena } from '../../dominio/errores-de-impresion.js';
import { MAXIMO_EN_FILA } from './generador-pdfkit-de-recibos.js';
import { dibujarHojaDeVacaciones } from './hoja-de-vacaciones.js';
import { rotuloDeReimpresion } from '../../aplicacion/impresion/marcas-del-impreso.js';

function documentoNuevo({ empresa }: DatosDelPdfDeVacaciones): PDFKit.PDFDocument {
  return new PDFDocument({
    size: [612, 792],
    margins: { top: 0, left: 0, bottom: 0, right: 0 },
    autoFirstPage: false,
    info: {
      Title: 'Constancia de vacaciones',
      Author: textoParaElPdf(empresa.nombre, 100),
      Subject: 'Constancia de vacaciones (Código de Trabajo, art. 137)',
      Creator: 'Arrancar',
      Producer: 'Arrancar',
    },
  });
}

/** Las constancias de vacaciones en PDF, de a una generación por vez y en memoria, como los recibos. */
export class GeneradorPdfkitDeConstanciaDeVacaciones implements GeneradorDePdfDeConstanciaDeVacaciones {
  private readonly turno = new Semaforo(1);
  private pendientes = 0;

  constructor(private readonly maximoEnFila = MAXIMO_EN_FILA) {}

  async generar(datos: DatosDelPdfDeVacaciones): Promise<Buffer> {
    if (this.pendientes > this.maximoEnFila) throw new ColaDeRecibosLlena();
    this.pendientes += 1;
    try {
      return await this.turno.ejecutar(() => this.escribir(datos));
    } finally {
      this.pendientes -= 1;
    }
  }

  private escribir(datos: DatosDelPdfDeVacaciones): Promise<Buffer> {
    const doc = documentoNuevo(datos);
    const trozos: Buffer[] = [];
    return new Promise<Buffer>((resolver, rechazar) => {
      doc.on('data', (trozo: Buffer) => trozos.push(trozo));
      doc.on('end', () => resolver(Buffer.concat(trozos)));
      doc.on('error', rechazar);
      try {
        const pincel = new PincelDelPdf(doc);
        for (const constancia of datos.constancias) {
          for (const rotulo of rotulosDe(constancia.reimpresionDe, datos.copias)) {
            dibujarHojaDeVacaciones(pincel, { empresa: datos.empresa, constancia, rotulo });
          }
        }
        doc.end();
      } catch (error) {
        rechazar(error);
      }
    });
  }
}

const ROTULOS = ['Original', 'Copia de la empresa'] as const;

const rotulosDe = (reimpresionDe: string | null, copias: 1 | 2): readonly string[] =>
  reimpresionDe === null ? ROTULOS.slice(0, copias) : [rotuloDeReimpresion(reimpresionDe)];
