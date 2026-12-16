import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import type { DatosDelPdfDeCertificado } from '../../aplicacion/dto/certificado.dto.js';

const MARGEN = 40;
const ANCHO = 612 - 2 * MARGEN;
const ALTO_DE_FILA = 16;
const COLUMNA_DEL_VALOR = 190;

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
    pincel.texto(empresa.nombre, { x: MARGEN, y: MARGEN, ancho: 330 }, { tamano: 12, negrita: true, maximo: 100 });
    pincel.texto(`NIT: ${empresa.nit ?? 'sin NIT'}`, { x: MARGEN, y: MARGEN + 16, ancho: 330 }, { tamano: 8 });
    pincel.linea({ x: MARGEN, y: MARGEN + 36 }, ANCHO, 1);
    pincel.texto('CERTIFICADO DE TRABAJO', { x: MARGEN, y: MARGEN + 56, ancho: ANCHO }, { tamano: 14, negrita: true });
    this.y = MARGEN + 90;
    for (const fila of certificado.filas) this.fila(fila.rotulo, fila.valor);
    for (const pedido of certificado.pedidos) this.pedido(pedido.rotulo, pedido.lineas);
    this.y += 24;
    pincel.texto(
      certificado.nota,
      { x: MARGEN, y: this.y, ancho: ANCHO },
      { tamano: 8, maximo: 200, color: '#444444' },
    );
    this.firma();
  }

  private fila(rotulo: string, valor: string): void {
    this.pincel.texto(rotulo, { x: MARGEN, y: this.y, ancho: COLUMNA_DEL_VALOR - 10 }, { tamano: 10, negrita: true });
    const caja = { x: MARGEN + COLUMNA_DEL_VALOR, y: this.y, ancho: ANCHO - COLUMNA_DEL_VALOR };
    this.pincel.texto(valor, caja, { tamano: 10, maximo: 120 });
    this.y += ALTO_DE_FILA;
  }

  private pedido(rotulo: string, lineas: string[]): void {
    for (const [i, linea] of lineas.entries()) {
      this.pincel.texto(
        i === 0 ? rotulo : '',
        { x: MARGEN, y: this.y, ancho: COLUMNA_DEL_VALOR - 10 },
        { tamano: 10, negrita: true },
      );
      const caja = { x: MARGEN + COLUMNA_DEL_VALOR, y: this.y, ancho: ANCHO - COLUMNA_DEL_VALOR };
      this.pincel.texto(linea, caja, { tamano: 10, maximo: 120 });
      this.y += ALTO_DE_FILA;
    }
  }

  private firma(): void {
    const y = this.y + 90;
    this.pincel.linea({ x: MARGEN, y }, 220, 0.6);
    this.pincel.linea({ x: MARGEN + 300, y }, 130, 0.6);
    this.pincel.texto('Firma y sello de la empresa', { x: MARGEN, y: y + 3, ancho: 220 }, { tamano: 8 });
    this.pincel.texto('Fecha', { x: MARGEN + 300, y: y + 3, ancho: 130 }, { tamano: 8 });
  }
}
