import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import { fechaDelRecibo, type Boleta, type FilaDeBoleta } from '../../aplicacion/impresion/boleta-de-pago.js';
import type { EmpresaParaImprimir, PlanillaParaImprimir } from '../../aplicacion/dto/impresion.dto.js';
import type { PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import { ddmmaaaaConBarras, MARCA_DE_PROYECTO, nitConGuion } from '../../aplicacion/impresion/marcas-del-impreso.js';
import { dibujarLoTrabajado, type HojaEnCurso } from './detalle-en-la-boleta.js';
import { dibujarMarcaDeAgua } from './marca-de-agua-de-la-boleta.js';
import { dibujarNotasYFirma } from './pie-de-la-boleta.js';
import { escribirRenglones } from './renglones-del-pdf.js';

/** Carta vertical, en puntos. */
export const TAMANO_DE_BOLETA: [number, number] = [612, 792];
const MARGEN = 40;
const ANCHO = TAMANO_DE_BOLETA[0] - 2 * MARGEN;
const LIMITE_INFERIOR = 752;
const ALTO_DE_FILA = 14;
/** Cuánto baja cada renglón de más de un texto que no cabe en uno. */
const RENGLON = 11;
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
    this.seccion('Cómo se calculó', this.datos.boleta.prestacion?.cuenta ?? []);
    this.seccion('Ingresos', this.datos.boleta.ingresos);
    this.detalle();
    this.seccion('Descuentos', this.datos.boleta.descuentos);
    this.seccion('Aportes de la empresa (no se descuentan al trabajador)', this.datos.boleta.aportes);
    this.totales();
    this.pie();
  }

  /** El formato es del recibo y de la constancia vigente; las versiones anteriores de esta se reimprimen como se emitieron. */
  private comoSeEscribe(valor: string, formato: (valor: string) => string): string {
    return this.datos.titulo === undefined || this.datos.boleta.fechasEscritas ? formato(valor) : valor;
  }

  private paginaNueva(): void {
    const { pincel, datos } = this;
    pincel.documento.addPage();
    if (datos.vistaPrevia) dibujarMarcaDeAgua(pincel, TAMANO_DE_BOLETA);
    const { planilla, boleta } = datos;
    const extraDeLaEmpresa = this.empresa();
    const derecha = { x: MARGEN + 330, ancho: ANCHO - 330 };
    pincel.texto(
      datos.titulo ?? boleta.prestacion?.titulo ?? 'RECIBO DE PAGO',
      { ...derecha, y: MARGEN },
      { tamano: 12, negrita: true, alinear: 'right' },
    );
    const numero = `No. ${boleta.numero} · Planilla ${numeroConAnio(planilla.numero, planilla.anio)}`;
    pincel.texto(numero, { ...derecha, y: MARGEN + 16 }, { tamano: 8, alinear: 'right' });
    const extra = Math.max(extraDeLaEmpresa, this.rotulo({ ...derecha, y: MARGEN + 28 }));
    pincel.linea({ x: MARGEN, y: MARGEN + 44 + extra }, ANCHO, 1);
    this.y = MARGEN + 54 + extra;
    if (datos.vistaPrevia) this.avisoDeVistaPrevia();
  }

  /** «Original», «Copia…» o la reimpresión con su fecha, entero; devuelve lo que bajó por no caber en un renglón. */
  private rotulo(caja: { x: number; y: number; ancho: number }): number {
    const estilo = { tamano: 8, negrita: true, alinear: 'right' as const };
    const renglones = this.pincel.parrafo(this.datos.rotulo, caja.ancho, estilo);
    escribirRenglones(this.pincel, renglones, { ...caja, estilo, paso: RENGLON });
    return RENGLON * (renglones.length - 1);
  }

  /** El nombre entero del patrono y su NIT; devuelve lo que el nombre bajó por ocupar más de un renglón. */
  private empresa(): number {
    const { pincel } = this;
    const { empresa } = this.datos;
    const estilo = { tamano: 12, negrita: true };
    const nombres = pincel.parrafo(empresa.nombre, 320, estilo);
    escribirRenglones(pincel, nombres, { x: MARGEN, y: MARGEN, ancho: 330, estilo, paso: 15 });
    const extra = 15 * (nombres.length - 1);
    const nit = empresa.nit === null ? 'sin NIT' : this.comoSeEscribe(empresa.nit, nitConGuion);
    pincel.texto(`NIT: ${nit}`, { x: MARGEN, y: MARGEN + 16 + extra, ancho: 330 }, { tamano: 8 });
    return extra;
  }

  private avisoDeVistaPrevia(): void {
    this.pincel.texto(
      MARCA_DE_PROYECTO,
      { x: MARGEN, y: this.y, ancho: ANCHO },
      { tamano: 9, negrita: true, color: '#B00020' },
    );
    this.y += ALTO_DE_FILA;
  }

  private persona(): void {
    const { trabajador, diasPagados } = this.datos.boleta;
    const { planilla } = this.datos;
    this.par('Trabajador', `${trabajador.nombre} (${trabajador.codigo})`);
    this.par('Puesto', trabajador.puesto);
    const fecha = (valor: string) => this.comoSeEscribe(valor, ddmmaaaaConBarras);
    const { prestacion } = this.datos.boleta;
    const { desde, hasta } = prestacion?.periodo ?? this.datos.boleta.periodo ?? planilla;
    const rotulo = prestacion ? 'Período que paga' : 'Período';
    this.par(rotulo, `${fecha(desde)} al ${fecha(hasta)} · Grupo ${planilla.grupo}`);
    // La constancia conserva el rótulo con que se emitió.
    const pago =
      this.datos.titulo === undefined
        ? fechaDelRecibo(this.datos.boleta, planilla.fechaDePago)
        : { rotulo: 'Fecha de pago', fecha: planilla.fechaDePago };
    const dias = prestacion ? '' : ` · Días pagados: ${diasPagados}`;
    this.par(pago.rotulo, `${fecha(pago.fecha)}${dias}`);
    this.y += 6;
  }

  private par(rotulo: string, valor: string): void {
    this.pincel.texto(rotulo, { x: MARGEN, y: this.y, ancho: 90 }, { tamano: 9, negrita: true });
    const estilo = { tamano: 9, maximo: 400 };
    const renglones = this.pincel.parrafo(valor, ANCHO - 95, estilo);
    escribirRenglones(this.pincel, renglones, { x: MARGEN + 95, y: this.y, ancho: ANCHO - 95, estilo, paso: RENGLON });
    this.y += ALTO_DE_FILA - 2 + RENGLON * (renglones.length - 1);
  }

  private detalle(): void {
    const { trabajado } = this.datos.boleta;
    if (trabajado === undefined) return;
    this.y = dibujarLoTrabajado(trabajado, this.enCurso());
  }

  /** Lo que otra pieza necesita para seguir dibujando en esta hoja. */
  private enCurso(): HojaEnCurso {
    return {
      pincel: this.pincel,
      margen: MARGEN,
      y: this.y,
      asegurar: (alto, y) => {
        this.y = y;
        this.asegurar(alto);
        return this.y;
      },
    };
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
    const { pincel } = this;
    const nombre = { tamano: 9 };
    const cuenta = { tamano: 8, color: '#555555' };
    const nombres = pincel.parrafo(fila.descripcion, COLUMNA_DEL_DETALLE - 10, nombre);
    const cuentas = pincel.parrafo(fila.detalle, 150, cuenta);
    const extra = RENGLON * (Math.max(nombres.length, cuentas.length, 1) - 1);
    this.asegurar(ALTO_DE_FILA + extra);
    const { y } = this;
    const izquierda = { x: MARGEN, y, ancho: COLUMNA_DEL_DETALLE - 10, estilo: nombre, paso: RENGLON };
    escribirRenglones(pincel, nombres, izquierda);
    const centro = { x: MARGEN + COLUMNA_DEL_DETALLE, y, ancho: 150, estilo: cuenta, paso: RENGLON };
    escribirRenglones(pincel, cuentas, centro);
    pincel.texto(
      fila.monto,
      { x: MARGEN + COLUMNA_DEL_MONTO, y, ancho: 90 },
      { tamano: 9, alinear: 'right', numero: true },
    );
    this.y += ALTO_DE_FILA + extra;
    if (fila.nota !== undefined) this.nota(fila.nota);
  }

  private nota(texto: string): void {
    const estilo = { tamano: 8, color: '#555555' };
    const renglones = this.pincel.parrafo(texto, ANCHO - 10, estilo);
    const paso = ALTO_DE_FILA - 4;
    this.asegurar(ALTO_DE_FILA + paso * (renglones.length - 1));
    const caja = { x: MARGEN + 10, y: this.y - 3, ancho: ANCHO - 10, estilo, paso };
    escribirRenglones(this.pincel, renglones, caja);
    this.y += paso * renglones.length;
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

  private pie(): void {
    const { boleta, leyenda } = this.datos;
    this.y = dibujarNotasYFirma({ notas: boleta.notas, leyenda, ancho: ANCHO }, this.enCurso());
  }

  /** Si el alto pedido no cabe en lo que queda de la página, sigue en otra. */
  private asegurar(alto: number): void {
    if (this.y + alto <= LIMITE_INFERIOR) return;
    this.paginaNueva();
  }
}
