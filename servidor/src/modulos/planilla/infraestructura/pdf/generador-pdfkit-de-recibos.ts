import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import PDFDocument from 'pdfkit';
import { Semaforo } from '../../../core/compartido/infraestructura/semaforo.js';
import { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { textoParaElPdf } from '../../../core/impresion/pdf/texto-para-el-pdf.js';
import type { DatosDelPdfDeRecibos, ReciboImprimible } from '../../aplicacion/dto/impresion.dto.js';
import { armarBoleta } from '../../aplicacion/impresion/boleta-de-pago.js';
import {
  armarConstancia,
  leyendaDeLaVersion,
  VERSION_ACTUAL_DEL_TEXTO,
} from '../../aplicacion/impresion/constancia-de-liquidacion.js';
import { esProyectoDeImpreso, rotuloDeReimpresion } from '../../aplicacion/impresion/marcas-del-impreso.js';
import type { GeneradorDePdfDeRecibos } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { ColaDeRecibosLlena } from '../../dominio/errores-de-impresion.js';
import { HojaDeBoleta, TAMANO_DE_BOLETA } from './hoja-de-boleta.js';

/** Cuántos PDF pueden esperar su turno (sin contar el que se dibuja); los demás se rechazan. */
export const MAXIMO_EN_FILA = 8;

const ROTULOS = ['Original', 'Copia de la empresa'] as const;

function documentoNuevo(datos: DatosDelPdfDeRecibos): PDFKit.PDFDocument {
  const { empresa, planilla } = datos;
  return new PDFDocument({
    size: TAMANO_DE_BOLETA,
    margins: { top: 0, left: 0, bottom: 0, right: 0 },
    autoFirstPage: false,
    info: {
      Title: `${datos.constancia ? 'Constancias de liquidación' : 'Recibos'} de la planilla ${numeroConAnio(planilla.numero, planilla.anio)}`,
      Author: textoParaElPdf(empresa.nombre, 100),
      Subject: 'Documento de la planilla (no es un documento tributario)',
      Creator: 'Arrancar',
      Producer: 'Arrancar',
    },
  });
}

/** Con qué versión sale la constancia y qué cita: con emisión, lo congelado en el original; en proyecto, lo de hoy. */
function loEmitido({ emisiones, pagaron }: NonNullable<DatosDelPdfDeRecibos['constancia']>, reciboId: string) {
  const enProyecto = { version: VERSION_ACTUAL_DEL_TEXTO, reimpresionDe: null, ordinaria: null };
  const emitida = emisiones[reciboId] ?? { ...enProyecto, planillas: pagaron[reciboId] ?? [] };
  const { version, reimpresionDe, ordinaria, planillas } = emitida;
  return { version, reimpresionDe, citas: { ordinaria, planillas } };
}

/** La hoja de un recibo: su boleta, o la constancia de liquidación con el detalle de sus prestaciones. */
function hojaDe(recibo: ReciboImprimible, datos: DatosDelPdfDeRecibos) {
  const { politica, constancia } = datos;
  if (constancia === undefined) {
    const { mostrarAportesPatronales } = politica;
    const { detalle, prestaciones: computos } = datos;
    const boleta = armarBoleta(recibo, { mostrarAportesPatronales, detalle, computos });
    const leyenda = boleta.prestacion?.leyenda ?? politica.leyendaDeConformidad;
    return { boleta, leyenda, titulo: undefined, rotulos: undefined };
  }
  const propios = constancia.computos.filter(({ reciboId }) => reciboId === recibo.id);
  const fechaDeFin = recibo.periodoDesde;
  const { version, reimpresionDe, citas } = loEmitido(constancia, recibo.id);
  const posteriores = datos.recibos.filter(
    (otro) => otro.trabajadorId === recibo.trabajadorId && otro.periodoDesde > fechaDeFin,
  );
  const boleta = armarConstancia(recibo, { computos: propios, fechaDeFin, ...citas, version, posteriores });
  const rotulos = reimpresionDe === null ? undefined : [rotuloDeReimpresion(reimpresionDe)];
  return { boleta, leyenda: leyendaDeLaVersion(version), titulo: 'CONSTANCIA DE LIQUIDACIÓN', rotulos };
}

function dibujar(doc: PDFKit.PDFDocument, datos: DatosDelPdfDeRecibos): void {
  const pincel = new PincelDelPdf(doc);
  const { empresa, planilla, politica } = datos;
  const vistaPrevia = esProyectoDeImpreso(planilla.estado);
  for (const recibo of datos.recibos) {
    const { boleta, leyenda, titulo, rotulos } = hojaDe(recibo, datos);
    for (const rotulo of rotulos ?? ROTULOS.slice(0, politica.copias)) {
      new HojaDeBoleta(pincel, { empresa, planilla, boleta, rotulo, leyenda, vistaPrevia, titulo }).dibujar();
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
