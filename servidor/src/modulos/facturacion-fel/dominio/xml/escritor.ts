import { XmlDeDteNoValido } from './errores.js';
import { prefijoDe, type NodoXml } from './nodo.js';

/** Lo que XML 1.0 no admite ni escapado: controles (salvo tabulador y saltos), sustitutos sueltos y U+FFFE/F. */
const NO_ADMITIDO = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
  '\t': '&#9;',
  '\n': '&#10;',
  '\r': '&#13;',
};

function escapar(valor: string, campo: string): string {
  if (NO_ADMITIDO.test(valor)) {
    throw new XmlDeDteNoValido(`${campo} trae un carácter que no se puede escribir en la factura.`);
  }
  return valor.replace(/[&<>"'\t\n\r]/g, (caracter) => ESCAPES[caracter]!);
}

type Espacios = Readonly<Record<string, string>>;

interface Contexto {
  espacios: Espacios;
  declarados: ReadonlySet<string>;
}

/** El `xmlns` se declara donde el prefijo aparece por primera vez. */
function declaracion(nodo: NodoXml, { espacios, declarados }: Contexto): [string, Contexto] {
  const prefijo = prefijoDe(nodo.nombre);
  const contexto = { espacios, declarados: new Set([...declarados, prefijo]) };
  if (declarados.has(prefijo)) return ['', contexto];
  return [` xmlns:${prefijo}="${espacios[prefijo]}"`, contexto];
}

function serializar(nodo: NodoXml, antes: Contexto): string {
  const [espacio, contexto] = declaracion(nodo, antes);
  const atributos = Object.entries(nodo.atributos)
    .map(([nombre, valor]) => ` ${nombre}="${escapar(valor, nombre)}"`)
    .join('');
  const contenido =
    nodo.texto === null
      ? nodo.hijos.map((hijo) => serializar(hijo, contexto)).join('')
      : escapar(nodo.texto, nodo.nombre);
  const abre = `<${nodo.nombre}${espacio}${atributos}`;
  return contenido ? `${abre}>${contenido}</${nodo.nombre}>` : `${abre}/>`;
}

/**
 * El árbol como texto XML, escapando todo valor y sin usar CDATA.
 * @throws XmlDeDteNoValido si un valor trae un carácter que XML no admite.
 */
export function escribirXml(raiz: NodoXml, espacios: Espacios): string {
  return `<?xml version="1.0" encoding="UTF-8"?>${serializar(raiz, { espacios, declarados: new Set() })}`;
}
