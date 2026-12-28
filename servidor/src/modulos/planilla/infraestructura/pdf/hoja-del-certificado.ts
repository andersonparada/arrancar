import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import type { DatosDelPdfDeCertificado } from '../../aplicacion/dto/certificado.dto.js';
import { escribirRenglones } from './renglones-del-pdf.js';

const MARGEN = 40;
const ANCHO = 612 - 2 * MARGEN;
const ALTO_DE_FILA = 16;
const COLUMNA_DEL_VALOR = 190;
const LIMITE_INFERIOR = 752;
/** El alto de la nota y la firma, que van juntas. */
const ALTO_DEL_CIERRE = 150;

/** La hoja del certificado de trabajo: encabezado de la empresa, los datos del artículo 87, lo pedido y la firma. */
export class HojaDelCertificado {
  private y = MARGEN;

  constructor(
    private readonly pincel: PincelDelPdf,
    private readonly datos: DatosDelPdfDeCertificado,
  ) {}

  dibujar(): void {
    const { pincel, datos } = this;
    pincel.documento.addPage();
    const { empresa, certificado } = datos;
    const extra = this.empresa(empresa);
    pincel.linea({ x: MARGEN, y: MARGEN + 36 + extra }, ANCHO, 1);
    const titulo = { x: MARGEN, y: MARGEN + 56 + extra, ancho: ANCHO };
    pincel.texto('CERTIFICADO DE TRABAJO', titulo, { tamano: 14, negrita: true });
    this.y = MARGEN + 90 + extra;
    for (const fila of certificado.filas) this.fila(fila.rotulo, fila.valor);
    for (const pedido of certificado.pedidos) this.pedido(pedido.rotulo, pedido.lineas);
    this.cierre();
  }

  /** El nombre entero del patrono y su NIT; devuelve lo que el nombre bajó por ocupar más de un renglón. */
  private empresa({ nombre, nit }: DatosDelPdfDeCertificado['empresa']): number {
    const estilo = { tamano: 12, negrita: true };
    const renglones = this.pincel.parrafo(nombre, ANCHO, estilo);
    escribirRenglones(this.pincel, renglones, { x: MARGEN, y: MARGEN, ancho: ANCHO, estilo, paso: 15 });
    const extra = 15 * (renglones.length - 1);
    this.pincel.texto(`NIT: ${nit ?? 'sin NIT'}`, { x: MARGEN, y: MARGEN + 16 + extra, ancho: 330 }, { tamano: 8 });
    return extra;
  }

  private cierre(): void {
    this.asegurar(ALTO_DEL_CIERRE);
    this.y += 24;
    const estilo = { tamano: 8, color: '#444444' };
    const renglones = this.pincel.parrafo(this.datos.certificado.nota, ANCHO, estilo);
    escribirRenglones(this.pincel, renglones, { x: MARGEN, y: this.y, ancho: ANCHO, estilo, paso: 11 });
    this.y += 11 * (renglones.length - 1);
    this.firma();
  }

  private fila(rotulo: string, valor: string): void {
    const estilo = { tamano: 10 };
    const ancho = ANCHO - COLUMNA_DEL_VALOR;
    const renglones = this.pincel.parrafo(valor, ancho, estilo);
    this.asegurar(ALTO_DE_FILA * renglones.length);
    this.pincel.texto(rotulo, { x: MARGEN, y: this.y, ancho: COLUMNA_DEL_VALOR - 10 }, { tamano: 10, negrita: true });
    const lugar = { x: MARGEN + COLUMNA_DEL_VALOR, y: this.y, ancho, estilo, paso: ALTO_DE_FILA };
    escribirRenglones(this.pincel, renglones, lugar);
    this.y += ALTO_DE_FILA * renglones.length;
  }

  private pedido(rotulo: string, lineas: string[]): void {
    for (const [i, linea] of lineas.entries()) this.fila(i === 0 ? rotulo : '', linea);
  }

  private asegurar(alto: number): void {
    if (this.y + alto <= LIMITE_INFERIOR) return;
    this.pincel.documento.addPage();
    this.y = MARGEN;
  }

  private firma(): void {
    const y = this.y + 90;
    this.pincel.linea({ x: MARGEN, y }, 220, 0.6);
    this.pincel.linea({ x: MARGEN + 300, y }, 130, 0.6);
    this.pincel.texto('Firma y sello de la empresa', { x: MARGEN, y: y + 3, ancho: 220 }, { tamano: 8 });
    this.pincel.texto('Fecha', { x: MARGEN + 300, y: y + 3, ancho: 130 }, { tamano: 8 });
  }
}
