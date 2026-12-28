import { fileURLToPath } from 'node:url';
import { enRenglones } from './en-renglones.js';
import { textoParaElPdf } from './texto-para-el-pdf.js';

/** Las fuentes viajan en el repositorio (`servidor/recursos/fuentes`), tanto en `src` como en `dist`; nunca de la red. */
const rutaDeFuente = (archivo: string) =>
  fileURLToPath(new URL(`../../../../../recursos/fuentes/${archivo}`, import.meta.url));

const REGULAR = 'regular';
const NEGRITA = 'negrita';
const TAMANO_MINIMO = 4;
/** Lo que no se recorta deja este aire antes de la columna siguiente; si no cabe así, va en dos renglones. */
const AIRE_DEL_DATO = 3;
/** Lo que hay entre los dos renglones de un dato partido, además del alto de la letra: sin esto se montan. */
const ENTRE_RENGLONES = 0.5;

/** Cuánto baja el segundo renglón de un dato partido escrito con esa letra. */
export const pasoDeRenglon = (tamano: number): number => tamano + ENTRE_RENGLONES;
const SIN_GLIFO = '?';
/** Tope de seguridad de un texto que se parte en renglones: muy por encima de cualquier frase del sistema. */
const MAXIMO_DE_PARRAFO = 4000;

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
    const { tamano, alinear = 'left' } = estilo;
    const limpio = this.preparado(texto, estilo);
    if (estilo.completo) {
      this.entero(limpio, caja, { tamano, alinear });
      return;
    }
    const [visible, tamanoFinal] = this.ajustado(limpio, caja.ancho, estilo);
    doc.fontSize(tamanoFinal).text(visible, caja.x, caja.y, { width: caja.ancho, align: alinear, lineBreak: false });
  }

  /**
   * Lo que se lee entero (una nota, una leyenda): los renglones en que cabe en `ancho`, sin recortar con «…». Cada uno se
   * dibuja después con `texto` y el mismo estilo.
   */
  parrafo(texto: string, ancho: number, estilo: Estilo): string[] {
    const limpio = this.preparado(texto, { maximo: MAXIMO_DE_PARRAFO, ...estilo });
    this.doc.fontSize(estilo.tamano);
    return enRenglones(limpio, ancho, (trozo) => this.doc.widthOfString(trozo));
  }

  /** En cuántos renglones saldrá un dato que no se recorta, para darle a la fila el alto que pide. */
  renglones(texto: string, ancho: number, estilo: Estilo): string[] {
    const limpio = this.preparado(texto, estilo);
    this.doc.fontSize(estilo.tamano);
    return this.doc.widthOfString(limpio) <= ancho - AIRE_DEL_DATO ? [limpio] : enDosRenglones(limpio);
  }

  /** Deja puesta la fuente y devuelve el texto limpio y solo con lo que la fuente tiene. */
  private preparado(texto: string, { negrita, color = '#000000', maximo = 60 }: Estilo): string {
    this.doc.font(negrita ? NEGRITA : REGULAR).fillColor(color);
    return this.conGlifos(textoParaElPdf(texto, maximo));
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
    // Los dos renglones bajan desde el de la fila: la tabla ya le dio a la fila el alto de dos.
    const mayor = Math.max(...renglones.map((renglon) => this.doc.widthOfString(renglon)));
    this.doc.fontSize(Math.min(tamano, (tamano * ancho) / mayor));
    renglones.forEach((renglon, indice) => {
      const opciones = { width: ancho, align: alinear, lineBreak: false };
      this.doc.text(renglon, caja.x, caja.y + indice * pasoDeRenglon(tamano), opciones);
    });
  }

  /**
   * Un título fijo del programa (no del usuario) que puede ocupar varias líneas dentro de su columna. Si no cabe
   * entero en su alto, se achica: un encabezado nunca sale cortado.
   */
  titulo(texto: string, caja: Caja & { alto: number }, tamano: number): void {
    this.doc.font(NEGRITA).fillColor('#000000').fontSize(tamano);
    let letra = tamano;
    while (letra > TAMANO_MINIMO && this.doc.heightOfString(texto, { width: caja.ancho }) > caja.alto) {
      letra -= 0.25;
      this.doc.fontSize(letra);
    }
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
