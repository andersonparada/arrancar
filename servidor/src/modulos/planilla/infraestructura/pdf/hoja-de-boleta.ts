import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import { fechaDelRecibo, type Boleta, type FilaDeBoleta } from '../../aplicacion/impresion/boleta-de-pago.js';
import type { EmpresaParaImprimir, PlanillaParaImprimir } from '../../aplicacion/dto/impresion.dto.js';
import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { ddmmaaaaConBarras, MARCA_DE_PROYECTO, nitConGuion } from '../../aplicacion/impresion/marcas-del-impreso.js';
import { dibujarLoTrabajado } from './detalle-en-la-boleta.js';

/** Carta vertical, en puntos. */
export const TAMANO_DE_BOLETA: [number, number] = [612, 792];
const MARGEN = 40;
const ANCHO = TAMANO_DE_BOLETA[0] - 2 * MARGEN;
const LIMITE_INFERIOR = 690;
const ALTO_DE_FILA = 14;
const COLUMNA_DEL_DETALLE = 250;
const COLUMNA_DEL_MONTO = ANCHO - 90;

export interface DatosDeLaHoja {
  empresa: EmpresaParaImprimir;
  planilla: PlanillaParaImprimir;
  boleta: Boleta;
  /** «Original» o «Copia de la empresa». */
  rotulo: string;
  leyenda: string;
  /** La planilla aún no se aprueba: es un proyecto con la marca fija y no vale como constancia. */
  vistaPrevia: boolean;
  /** Lo que dice el encabezado; por omisión, «RECIBO DE PAGO». */
  titulo?: string;
}

/**
 * Una hoja del recibo: encabezado, datos de la persona, ingresos, descuentos, totales, notas y firma. Si las filas no
 * caben, sigue en otra página con el encabezado repetido.
 */
export class HojaDeBoleta {
  private y = MARGEN;

  constructor(
    private readonly pincel: PincelDelPdf,
    private readonly datos: DatosDeLaHoja,
  ) {}

  dibujar(): void {
    this.paginaNueva();
    this.persona();
    this.seccion('Ingresos', this.datos.boleta.ingresos);
    this.detalle();
    this.seccion('Descuentos', this.datos.boleta.descuentos);
    this.seccion('Aportes de la empresa (no se descuentan al trabajador)', this.datos.boleta.aportes);
    this.totales();
    this.notas();
    this.firma();
  }

  /** El formato es del recibo de pago; la constancia (la que trae título) se reimprime como se emitió. */
  private comoSeEscribe(valor: string, formato: (valor: string) => string): string {
    return this.datos.titulo === undefined ? formato(valor) : valor;
  }

  private paginaNueva(): void {
    const { pincel, datos } = this;
    pincel.documento.addPage();
    if (datos.vistaPrevia) this.marcaDeAgua();
    const { empresa, planilla, boleta, rotulo } = datos;
    pincel.texto(empresa.nombre, { x: MARGEN, y: MARGEN, ancho: 330 }, { tamano: 12, negrita: true, maximo: 100 });
    const nit = empresa.nit === null ? 'sin NIT' : this.comoSeEscribe(empresa.nit, nitConGuion);
    pincel.texto(`NIT: ${nit}`, { x: MARGEN, y: MARGEN + 16, ancho: 330 }, { tamano: 8 });
    const derecha = { x: MARGEN + 330, ancho: ANCHO - 330 };
    pincel.texto(
      datos.titulo ?? 'RECIBO DE PAGO',
      { ...derecha, y: MARGEN },
      { tamano: 12, negrita: true, alinear: 'right' },
    );
    const numero = `No. ${boleta.numero} · Planilla ${numeroConAnio(planilla.numero, planilla.anio)}`;
    pincel.texto(numero, { ...derecha, y: MARGEN + 16 }, { tamano: 8, alinear: 'right' });
    pincel.texto(rotulo, { ...derecha, y: MARGEN + 28 }, { tamano: 8, negrita: true, alinear: 'right' });
    pincel.linea({ x: MARGEN, y: MARGEN + 44 }, ANCHO, 1);
    this.y = MARGEN + 54;
    if (datos.vistaPrevia) this.avisoDeVistaPrevia();
  }

  private avisoDeVistaPrevia(): void {
    this.pincel.texto(
      MARCA_DE_PROYECTO,
      { x: MARGEN, y: this.y, ancho: ANCHO },
      { tamano: 9, negrita: true, color: '#B00020' },
    );
    this.y += ALTO_DE_FILA;
  }

  /** La marca diagonal que cruza toda la hoja de un proyecto; se dibuja primero y el contenido queda encima. */
  private marcaDeAgua(): void {
    const { documento } = this.pincel;
    const [ancho, alto] = TAMANO_DE_BOLETA;
    documento.save();
    documento.opacity(0.16).rotate(-35, { origin: [ancho / 2, alto / 2] });
    this.pincel.texto(
      'PROYECTO',
      { x: 0, y: alto / 2 - 60, ancho },
      { tamano: 96, negrita: true, alinear: 'center', color: '#B00020' },
    );
    this.pincel.texto(
      MARCA_DE_PROYECTO,
      { x: 0, y: alto / 2 + 50, ancho },
      { tamano: 17, negrita: true, alinear: 'center', color: '#B00020', maximo: 100 },
    );
    documento.restore();
  }

  private persona(): void {
    const { trabajador, diasPagados } = this.datos.boleta;
    const { planilla } = this.datos;
    this.par('Trabajador', `${trabajador.nombre} (${trabajador.codigo})`);
    this.par('Puesto', trabajador.puesto);
    const fecha = (valor: string) => this.comoSeEscribe(valor, ddmmaaaaConBarras);
    this.par('Período', `${fecha(planilla.desde)} al ${fecha(planilla.hasta)} · Grupo ${planilla.grupo}`);
    // La constancia conserva el rótulo con que se emitió.
    const pago =
      this.datos.titulo === undefined
        ? fechaDelRecibo(this.datos.boleta, planilla.fechaDePago)
        : { rotulo: 'Fecha de pago', fecha: planilla.fechaDePago };
    this.par(pago.rotulo, `${fecha(pago.fecha)} · Días pagados: ${diasPagados}`);
    this.y += 6;
  }

  private par(rotulo: string, valor: string): void {
    this.pincel.texto(rotulo, { x: MARGEN, y: this.y, ancho: 90 }, { tamano: 9, negrita: true });
    this.pincel.texto(valor, { x: MARGEN + 95, y: this.y, ancho: ANCHO - 95 }, { tamano: 9, maximo: 120 });
    this.y += ALTO_DE_FILA - 2;
  }

  private detalle(): void {
    const { trabajado } = this.datos.boleta;
    if (trabajado === undefined) return;
    this.y = dibujarLoTrabajado(trabajado, {
      pincel: this.pincel,
      margen: MARGEN,
      y: this.y,
      asegurar: (alto, y) => {
        this.y = y;
        this.asegurar(alto);
        return this.y;
      },
    });
  }

  private seccion(titulo: string, filas: FilaDeBoleta[]): void {
    if (filas.length === 0) return;
    this.asegurar(ALTO_DE_FILA * 2);
    this.pincel.texto(titulo, { x: MARGEN, y: this.y, ancho: ANCHO }, { tamano: 9, negrita: true, color: '#333333' });
    this.pincel.linea({ x: MARGEN, y: this.y + 12 }, ANCHO);
    this.y += ALTO_DE_FILA + 2;
    for (const fila of filas) this.fila(fila);
    this.y += 4;
  }

  private fila(fila: FilaDeBoleta): void {
    this.asegurar(ALTO_DE_FILA);
    const { pincel, y } = this;
    pincel.texto(fila.descripcion, { x: MARGEN, y, ancho: COLUMNA_DEL_DETALLE - 10 }, { tamano: 9, maximo: 60 });
    pincel.texto(fila.detalle, { x: MARGEN + COLUMNA_DEL_DETALLE, y, ancho: 150 }, { tamano: 8, color: '#555555' });
    pincel.texto(
      fila.monto,
      { x: MARGEN + COLUMNA_DEL_MONTO, y, ancho: 90 },
      { tamano: 9, alinear: 'right', numero: true },
    );
    this.y += ALTO_DE_FILA;
    if (fila.nota !== undefined) this.nota(fila.nota);
  }

  private nota(texto: string): void {
    this.asegurar(ALTO_DE_FILA);
    const caja = { x: MARGEN + 10, y: this.y - 3, ancho: ANCHO - 10 };
    this.pincel.texto(texto, caja, { tamano: 8, maximo: 200, color: '#555555' });
    this.y += ALTO_DE_FILA - 4;
  }

  private totales(): void {
    const { devengado, totalDeDescuentos, neto } = this.datos.boleta;
    this.asegurar(ALTO_DE_FILA * 4);
    this.pincel.linea({ x: MARGEN, y: this.y }, ANCHO, 1);
    this.y += 4;
    this.total('Total devengado', devengado, false);
    this.total('Total de descuentos', totalDeDescuentos, false);
    this.total('NETO A RECIBIR', neto, true);
  }

  private total(rotulo: string, monto: string, negrita: boolean): void {
    const tamano = negrita ? 11 : 9;
    this.pincel.texto(rotulo, { x: MARGEN, y: this.y, ancho: COLUMNA_DEL_DETALLE }, { tamano, negrita });
    this.pincel.texto(
      `Q ${monto}`,
      { x: MARGEN + COLUMNA_DEL_MONTO - 40, y: this.y, ancho: 130 },
      { tamano, negrita, alinear: 'right', numero: true },
    );
    this.y += ALTO_DE_FILA + (negrita ? 2 : 0);
  }

  private notas(): void {
    for (const nota of this.datos.boleta.notas) {
      this.asegurar(ALTO_DE_FILA);
      this.pincel.texto(nota, { x: MARGEN, y: this.y, ancho: ANCHO }, { tamano: 8, maximo: 160, color: '#444444' });
      this.y += ALTO_DE_FILA - 2;
    }
  }

  private firma(): void {
    this.asegurar(90);
    this.y += 20;
    this.pincel.texto(this.datos.leyenda, { x: MARGEN, y: this.y, ancho: ANCHO }, { tamano: 8, maximo: 300 });
    const y = this.y + 52;
    this.pincel.linea({ x: MARGEN, y }, 220, 0.6);
    this.pincel.linea({ x: MARGEN + 300, y }, 130, 0.6);
    this.pincel.texto('Firma o huella del trabajador', { x: MARGEN, y: y + 3, ancho: 220 }, { tamano: 8 });
    this.pincel.texto('Fecha', { x: MARGEN + 300, y: y + 3, ancho: 130 }, { tamano: 8 });
    this.y = y + 20;
  }

  /** Si el alto pedido no cabe en lo que queda de la página, sigue en otra. */
  private asegurar(alto: number): void {
    if (this.y + alto <= LIMITE_INFERIOR) return;
    this.paginaNueva();
  }
}
