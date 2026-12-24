import { fileURLToPath } from 'node:url';
import { textoParaElPdf } from './texto-para-el-pdf.js';

/** Las fuentes viajan en el repositorio (`servidor/recursos/fuentes`), tanto en `src` como en `dist`; nunca de la red. */
const rutaDeFuente = (archivo: string) =>
  fileURLToPath(new URL(`../../../../../recursos/fuentes/${archivo}`, import.meta.url));

const REGULAR = 'regular';
const NEGRITA = 'negrita';
const TAMANO_MINIMO = 4;
/** Lo que no se recorta deja este aire antes de la columna siguiente; si no cabe así, va en dos renglones. */
const AIRE_DEL_DATO = 3;
/** Separación entre los dos renglones de un dato partido, y cuánto sube el primero para que quepan en la fila. */
const PASO_DEL_RENGLON = 5;
const SUBIDA_DEL_PRIMERO = 1.5;
const SIN_GLIFO = '?';

interface FuenteConGlifos {
  hasGlyphForCodePoint(punto: number): boolean;
}

export interface Caja {
  x: number;
  y: number;
  ancho: number;
}

export interface Estilo {
  tamano: number;
  negrita?: boolean;
  alinear?: 'left' | 'right' | 'center';
  /** Cuántos caracteres admite el texto antes de recortarse con «…». */
  maximo?: number;
  /** Los números nunca se recortan: si no caben, se achican. */
  numero?: boolean;
  color?: string;
  /** Un dato que no puede salir incompleto (el número de un documento): va en dos renglones con la misma letra. */
  completo?: boolean;
}

/** Parte por un guion cercano a la mitad y, si no lo hay, justo por la mitad. */
function enDosRenglones(texto: string): string[] {
  const letras = Array.from(texto);
  const mitad = Math.ceil(letras.length / 2);
  const guiones = letras.flatMap((letra, i) => (letra === '-' && Math.abs(i + 1 - mitad) <= mitad / 3 ? [i + 1] : []));
  const corte = guiones.sort((a, b) => Math.abs(a - mitad) - Math.abs(b - mitad))[0] ?? mitad;
  return [letras.slice(0, corte).join(''), letras.slice(corte).join('')];
}

/**
 * Lo único que escribe texto en el PDF: limpia lo que viene del usuario, cambia por «?» lo que la fuente no tiene y lo
 * ajusta a su columna en una línea. Nada de lo que recibe se interpreta como enlace, imagen ni ruta.
 */
export class PincelDelPdf {
  constructor(private readonly doc: PDFKit.PDFDocument) {
    doc.registerFont(REGULAR, rutaDeFuente('NotoSans-Regular.ttf'));
    doc.registerFont(NEGRITA, rutaDeFuente('NotoSans-Bold.ttf'));
  }

  get documento(): PDFKit.PDFDocument {
    return this.doc;
  }

  texto(texto: string, caja: Caja, estilo: Estilo): void {
    const { doc } = this;
    const { tamano, negrita = false, alinear = 'left', color = '#000000' } = estilo;
    doc.font(negrita ? NEGRITA : REGULAR).fillColor(color);
    const limpio = this.conGlifos(textoParaElPdf(texto, estilo.maximo ?? 60));
    if (estilo.completo) {
      this.entero(limpio, caja, { tamano, alinear });
      return;
    }
    const [visible, tamanoFinal] = this.ajustado(limpio, caja.ancho, estilo);
    doc.fontSize(tamanoFinal).text(visible, caja.x, caja.y, { width: caja.ancho, align: alinear, lineBreak: false });
  }

  /** Lo que se escribe en un renglón y a qué tamaño: los números se achican y los textos se recortan. */
  private ajustado(texto: string, ancho: number, { tamano, numero }: Estilo): [string, number] {
    return numero
      ? [texto, this.tamanoQueCabe(texto, ancho, tamano)]
      : [this.recortadoAlAncho(texto, ancho, tamano), tamano];
  }

  /**
   * Dibuja todo el texto, sin pegarse a la columna siguiente: en un renglón o en dos, con la misma letra que los demás.
   * Solo se achica si ni partido cabe.
   */
  private entero(texto: string, caja: Caja, estilo: Required<Pick<Estilo, 'tamano' | 'alinear'>>): void {
    const { tamano, alinear } = estilo;
    const ancho = caja.ancho - AIRE_DEL_DATO;
    this.doc.fontSize(tamano);
    const renglones = this.doc.widthOfString(texto) <= ancho ? [texto] : enDosRenglones(texto);
    const mayor = Math.max(...renglones.map((renglon) => this.doc.widthOfString(renglon)));
    this.doc.fontSize(Math.min(tamano, (tamano * ancho) / mayor));
    const primero = renglones.length === 1 ? caja.y : caja.y - SUBIDA_DEL_PRIMERO;
    renglones.forEach((renglon, indice) => {
      const opciones = { width: ancho, align: alinear, lineBreak: false };
      this.doc.text(renglon, caja.x, primero + indice * PASO_DEL_RENGLON, opciones);
    });
  }

  /** Un título fijo del programa (no del usuario) que puede ocupar varias líneas dentro de su columna. */
  titulo(texto: string, caja: Caja & { alto: number }, tamano: number): void {
    this.doc.font(NEGRITA).fillColor('#000000').fontSize(tamano);
    this.doc.text(texto, caja.x, caja.y, { width: caja.ancho, height: caja.alto, align: 'center', ellipsis: true });
  }

  linea(desde: { x: number; y: number }, ancho: number, grosor = 0.3): void {
    this.doc
      .lineWidth(grosor)
      .strokeColor('#555555')
      .moveTo(desde.x, desde.y)
      .lineTo(desde.x + ancho, desde.y)
      .stroke();
  }

  private conGlifos(texto: string): string {
    const fuente = (this.doc as unknown as { _font: { font: FuenteConGlifos } })._font.font;
    return Array.from(texto, (c) => (fuente.hasGlyphForCodePoint(c.codePointAt(0) ?? 0) ? c : SIN_GLIFO)).join('');
  }

  private tamanoQueCabe(texto: string, ancho: number, tamano: number): number {
    this.doc.fontSize(tamano);
    const natural = this.doc.widthOfString(texto);
    return natural <= ancho ? tamano : Math.max(TAMANO_MINIMO, (tamano * ancho) / natural);
  }

  private recortadoAlAncho(texto: string, ancho: number, tamano: number): string {
    this.doc.fontSize(tamano);
    if (this.doc.widthOfString(texto) <= ancho) return texto;
    const caracteres = Array.from(texto);
    const conPuntos = (cuantos: number) => `${caracteres.slice(0, cuantos).join('').trimEnd()}…`;
    let cabe = 0;
    let sobra = caracteres.length;
    while (cabe < sobra) {
      const medio = Math.ceil((cabe + sobra) / 2);
      if (this.doc.widthOfString(conPuntos(medio)) <= ancho) cabe = medio;
      else sobra = medio - 1;
    }
    return conPuntos(cabe);
  }
}
