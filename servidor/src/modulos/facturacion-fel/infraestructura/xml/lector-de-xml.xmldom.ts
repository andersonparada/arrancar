import { DOMParser, onWarningStopParsing, type Element, type Node } from '@xmldom/xmldom';
import { filtrarXml } from '../../../core/compartido/dominio/xml/filtro-de-xml.js';
import type { LectorDeXml } from '../../aplicacion/puertos/lector-de-xml.js';
import { XmlDeDteNoValido } from '../../dominio/xml/errores.js';
import { ESPACIO_DE_LA_ANULACION, ESPACIOS_DE_NOMBRES } from '../../dominio/xml/estructura.js';
import type { NodoXml } from '../../dominio/xml/nodo.js';

const ESPACIO_DE_FIRMA = 'http://www.w3.org/2000/09/xmldsig#';
const ELEMENTO = 1;
const TEXTO = [3, 4];

/** El prefijo lo decide el espacio de nombres, no el que traiga el archivo. */
const PREFIJOS = new Map([
  ...Object.entries(ESPACIOS_DE_NOMBRES).map(([prefijo, espacio]) => [espacio, prefijo] as const),
  [ESPACIO_DE_LA_ANULACION, 'dte'] as const,
]);

function nombreDe(elemento: Element): string {
  const prefijo = PREFIJOS.get(elemento.namespaceURI ?? '');
  if (!prefijo) throw new XmlDeDteNoValido(`El XML trae un elemento de origen desconocido: ${elemento.nodeName}.`);
  return `${prefijo}:${elemento.localName}`;
}

/** Las firmas cuelgan de la raíz y la adenda de `dte:SAT`: no son parte de lo que se compara. */
function seOmite(hijo: Element, padre: Element): boolean {
  if (hijo.namespaceURI === ESPACIO_DE_FIRMA) return padre === padre.ownerDocument!.documentElement;
  return hijo.localName === 'Adenda' && padre.localName === 'SAT';
}

function convertir(elemento: Element): NodoXml {
  const nodos = Array.from(elemento.childNodes as unknown as ArrayLike<Node>);
  const elementos = nodos.filter((n): n is Element => n.nodeType === ELEMENTO);
  const hijos = elementos.filter((hijo) => !seOmite(hijo, elemento)).map(convertir);
  const atributos = Array.from(elemento.attributes).filter((a) => a.name !== 'xmlns' && a.prefix !== 'xmlns');
  const texto = nodos
    .filter((n) => TEXTO.includes(n.nodeType))
    .map((n) => n.nodeValue)
    .join('');
  return {
    nombre: nombreDe(elemento),
    atributos: Object.fromEntries(atributos.map((a) => [a.name, a.value])),
    hijos,
    texto: hijos.length > 0 && !texto.trim() ? null : texto,
  };
}

export class LectorDeXmlConXmldom implements LectorDeXml {
  leer(contenido: Buffer): NodoXml {
    const texto = filtrarXml(contenido);
    const analizador = new DOMParser({ onError: onWarningStopParsing });
    try {
      return convertir(analizador.parseFromString(texto, 'text/xml').documentElement!);
    } catch (error) {
      if (error instanceof XmlDeDteNoValido) throw error;
      throw new XmlDeDteNoValido('El archivo no es un XML bien formado.');
    }
  }
}
