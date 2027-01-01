import type { Estilo, PincelDelPdf } from '../../../core/impresion/pdf/pincel-del-pdf.js';
import type { LineaDeOrdenDto } from '../../aplicacion/dto/orden.dto.js';
import type { PapelDeOrden } from '../../aplicacion/dto/papel.dto.js';
import {
  cantidadEscrita,
  dineroEscrito,
  fechaEscrita,
  marcaDelPapel,
  masIva,
  numeroDeOrden,
  totalPactado,
} from '../../dominio/texto-de-la-orden.js';

const MARGEN = 40;
const ANCHO = 612 - 2 * MARGEN;
const LIMITE_INFERIOR = 752;
const ALTO_DE_RENGLON = 13;

interface Columna {
  titulo: string;
  x: number;
  ancho: number;
  alinear: 'left' | 'right';
}

const CANTIDAD: Columna = { titulo: 'Cantidad', x: 0, ancho: 60, alinear: 'right' };
const UNIDAD: Columna = { titulo: 'Unidad', x: 68, ancho: 64, alinear: 'left' };
const PRECIO: Columna = { titulo: 'Precio', x: 352, ancho: 80, alinear: 'right' };
const TOTAL: Columna = { titulo: 'Total', x: 442, ancho: 90, alinear: 'right' };
const descripcion = (conPrecios: boolean): Columna => ({
  titulo: 'Descripción',
  x: 140,
  ancho: conPrecios ? 204 : ANCHO - 140,
  alinear: 'left',
});

/** La orden en hojas tamaño carta: quién pide, a quién, qué, cuánto y para cuándo. */
export class HojaDeLaOrden {
  private y = MARGEN;
  private readonly conPrecios: boolean;

  constructor(
    private readonly pincel: PincelDelPdf,
    private readonly papel: PapelDeOrden,
  ) {
    this.conPrecios = papel.orden.totalConIva !== null;
  }

  dibujar(): void {
    this.pincel.documento.addPage();
    this.encabezado();
    this.titulosDeLaTabla();
    for (const linea of this.papel.orden.lineas) this.linea(linea);
    this.total();
    this.notas();
  }

  private escribir(texto: string, estilo: Estilo, caja = { x: MARGEN, ancho: ANCHO }): void {
    for (const renglon of this.pincel.parrafo(texto, caja.ancho, estilo)) {
      this.asegurar(estilo.tamano + 4);
      this.pincel.texto(renglon, { ...caja, y: this.y }, { ...estilo, maximo: renglon.length });
      this.y += estilo.tamano + 4;
    }
  }

  private encabezado(): void {
    const { empresa, orden } = this.papel;
    this.escribir(empresa.nombre, { tamano: 14, negrita: true });
    if (empresa.nit) this.escribir(`NIT: ${empresa.nit}`, { tamano: 9 });
    this.pincel.linea({ x: MARGEN, y: this.y + 2 }, ANCHO, 1);
    this.y += 12;
    this.escribir(`ORDEN DE COMPRA ${numeroDeOrden(orden)}`, { tamano: 13, negrita: true });
    const marca = marcaDelPapel(orden.estado);
    if (marca) this.escribir(marca, { tamano: 16, negrita: true, color: '#b91c1c' });
    if (orden.version > 1)
      this.escribir(`Versión ${orden.version}: reemplaza las anteriores.`, { tamano: 10, negrita: true });
    this.escribir(`Fecha: ${fechaEscrita(orden.fecha)}`, { tamano: 10 });
    if (orden.fechaEsperada) this.escribir(`Se espera el: ${fechaEscrita(orden.fechaEsperada)}`, { tamano: 10 });
    this.y += 6;
    const nit = orden.proveedorNit ? ` (NIT ${orden.proveedorNit})` : '';
    this.escribir(`Proveedor: ${orden.proveedorNombre}${nit}`, { tamano: 11, negrita: true });
    this.y += 8;
  }

  private columnas(): Columna[] {
    const base = [CANTIDAD, UNIDAD, descripcion(this.conPrecios)];
    return this.conPrecios ? [...base, PRECIO, TOTAL] : base;
  }

  private titulosDeLaTabla(): void {
    for (const c of this.columnas()) {
      const caja = { x: MARGEN + c.x, y: this.y, ancho: c.ancho };
      this.pincel.texto(c.titulo, caja, { tamano: 9, negrita: true, alinear: c.alinear });
    }
    this.pincel.linea({ x: MARGEN, y: this.y + 13 }, ANCHO, 0.6);
    this.y += 18;
  }

  private linea(linea: LineaDeOrdenDto): void {
    const estilo = { tamano: 9 };
    const texto = descripcion(this.conPrecios);
    const renglones = this.pincel.parrafo(linea.descripcion, texto.ancho, estilo);
    const alto = ALTO_DE_RENGLON * renglones.length + 5;
    if (this.y + alto > LIMITE_INFERIOR) {
      this.nuevaHoja();
      this.titulosDeLaTabla();
    }
    renglones.forEach((renglon, i) => {
      const caja = { x: MARGEN + texto.x, y: this.y + i * ALTO_DE_RENGLON, ancho: texto.ancho };
      this.pincel.texto(renglon, caja, { ...estilo, maximo: renglon.length });
    });
    this.celdas(linea);
    this.pincel.linea({ x: MARGEN, y: this.y + alto - 3 }, ANCHO, 0.15);
    this.y += alto;
  }

  private celdas(linea: LineaDeOrdenDto): void {
    const { moneda } = this.papel.orden;
    const pactado = linea.precioUnitario;
    const celdas: [Columna, string][] = [
      [CANTIDAD, cantidadEscrita(linea.cantidad)],
      [UNIDAD, linea.unidadNombre ?? ''],
      ...(this.conPrecios
        ? ([
            [PRECIO, pactado ? `${dineroEscrito(pactado, moneda)}${masIva(linea) ? ' + IVA' : ''}` : 'Por confirmar'],
            [TOTAL, pactado && linea.total ? dineroEscrito(linea.total, moneda) : ''],
          ] as [Columna, string][])
        : []),
    ];
    for (const [c, texto] of celdas) {
      const caja = { x: MARGEN + c.x, y: this.y, ancho: c.ancho };
      this.pincel.texto(texto, caja, { tamano: 9, alinear: c.alinear, numero: c.alinear === 'right' });
    }
  }

  private total(): void {
    const { moneda } = this.papel.orden;
    const total = totalPactado(this.papel.orden);
    if (!total) return;
    this.asegurar(24);
    this.y += 4;
    const caja = { x: MARGEN + 250, y: this.y, ancho: ANCHO - 250 };
    this.pincel.texto(`Total (IVA incluido): ${dineroEscrito(total, moneda)}`, caja, {
      tamano: 12,
      negrita: true,
      alinear: 'right',
    });
    this.y += 24;
  }

  private notas(): void {
    const { condiciones, observaciones } = this.papel.orden;
    this.y += 10;
    if (condiciones) this.escribir(`Condiciones: ${condiciones}`, { tamano: 10 });
    if (observaciones) this.escribir(`Observaciones: ${observaciones}`, { tamano: 10 });
  }

  private asegurar(alto: number): void {
    if (this.y + alto > LIMITE_INFERIOR) this.nuevaHoja();
  }

  private nuevaHoja(): void {
    this.pincel.documento.addPage();
    this.y = MARGEN;
  }
}
