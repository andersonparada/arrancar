import { DatoInvalido } from '../errores.js';

/** Topes de seguridad de un XML que llega de fuera (reglas de ARC-X); no son configurables. */
export const TOPES_DE_XML = { bytes: 1024 * 1024, profundidad: 30, elementos: 20_000 } as const;

export class XmlNoAceptado extends DatoInvalido {
  readonly codigo = 'xml_no_aceptado';

  constructor(motivo: string) {
    super(`El archivo XML no se acepta: ${motivo}.`);
  }
}

/** Solo UTF-8: otra codificación podría esconder lo que las demás revisiones buscan. */
function decodificar(contenido: Uint8Array): string {
  if (contenido.length > TOPES_DE_XML.bytes) throw new XmlNoAceptado('pesa más de 1 MB');
  let texto: string;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(contenido);
  } catch {
    throw new XmlNoAceptado('no está escrito en UTF-8');
  }
  if (texto.includes('\u0000')) throw new XmlNoAceptado('no está escrito en UTF-8');
  return texto;
}

/** Quita la declaración `<?xml …?>` del principio, la única instrucción que se admite. */
function sinDeclaracion(texto: string): string {
  if (!/^<\?xml\s/.test(texto)) return texto;
  const fin = texto.indexOf('?>');
  if (fin < 0) throw new XmlNoAceptado('la declaración está incompleta');
  const codificacion = /encoding\s*=\s*["']([^"']*)["']/.exec(texto.slice(0, fin))?.[1];
  if (codificacion && codificacion.toLowerCase() !== 'utf-8') throw new XmlNoAceptado('no está escrito en UTF-8');
  return texto.slice(fin + 2);
}

/** Comentarios y CDATA pueden traer `<`: se saltan enteros. */
const BLOQUES = [
  ['<!--', '-->'],
  ['<![CDATA[', ']]>'],
] as const;

function finDeBloque(texto: string, inicio: number): number | null {
  const bloque = BLOQUES.find(([abre]) => texto.startsWith(abre, inicio));
  if (!bloque) return null;
  const fin = texto.indexOf(bloque[1], inicio + bloque[0].length);
  if (fin < 0) throw new XmlNoAceptado('está cortado');
  return fin + bloque[1].length;
}

/** El `>` que cierra la etiqueta, sin contar los que van dentro de un atributo. */
function finDeEtiqueta(texto: string, inicio: number): number {
  const etiqueta = /<(?:[^<>"']|"[^"]*"|'[^']*')*>/y;
  etiqueta.lastIndex = inicio;
  if (!etiqueta.test(texto)) throw new XmlNoAceptado('está mal formado');
  return etiqueta.lastIndex;
}

interface Cuenta {
  profundidad: number;
  elementos: number;
}

function contar(etiqueta: string, cuenta: Cuenta): void {
  if (etiqueta.startsWith('</')) {
    cuenta.profundidad -= 1;
    return;
  }
  cuenta.elementos += 1;
  cuenta.profundidad += 1;
  if (cuenta.profundidad > TOPES_DE_XML.profundidad) throw new XmlNoAceptado('tiene demasiados niveles');
  if (cuenta.elementos > TOPES_DE_XML.elementos) throw new XmlNoAceptado('tiene demasiados elementos');
  if (etiqueta.endsWith('/>')) cuenta.profundidad -= 1;
}

/** Lee lo que empieza en `inicio` (un `<`) y devuelve dónde sigue. */
function leerMarca(texto: string, inicio: number, cuenta: Cuenta): number {
  const bloque = finDeBloque(texto, inicio);
  if (bloque !== null) return bloque;
  if (texto[inicio + 1] === '!' || texto[inicio + 1] === '?') {
    throw new XmlNoAceptado('trae DOCTYPE, ENTITY u otras instrucciones');
  }
  const fin = finDeEtiqueta(texto, inicio);
  contar(texto.slice(inicio, fin), cuenta);
  return fin;
}

/**
 * Filtro previo a cualquier lector de XML: tamaño, UTF-8, sin DOCTYPE, ENTITY ni instrucciones y con topes de niveles
 * y de elementos. No comprueba que el documento esté bien formado: eso lo hace el lector.
 * @returns el texto ya decodificado, sin la marca de orden de bytes.
 * @throws XmlNoAceptado
 */
export function filtrarXml(contenido: Uint8Array): string {
  const texto = decodificar(contenido);
  const cuerpo = sinDeclaracion(texto);
  const cuenta: Cuenta = { profundidad: 0, elementos: 0 };
  let posicion = cuerpo.indexOf('<');
  while (posicion >= 0) posicion = cuerpo.indexOf('<', leerMarca(cuerpo, posicion, cuenta));
  if (cuenta.elementos === 0) throw new XmlNoAceptado('no tiene ningún elemento');
  return texto;
}
