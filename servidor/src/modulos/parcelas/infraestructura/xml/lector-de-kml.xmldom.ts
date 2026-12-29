/**
 * Del KML solo se toman los contornos (`Polygon` y `LineString`) y el nombre de cada `Placemark`, con una lista de
 * permitidos: lo demás (enlaces, estilos, descripciones, puntos) se salta con su contenido. Antes de analizar pasa por
 * el filtro del core: sin DOCTYPE ni ENTITY, UTF-8, 1 MB, 30 niveles y 20,000 elementos.
 */
import { DOMParser, onWarningStopParsing, type Element, type Node } from '@xmldom/xmldom';
import { filtrarXml } from '../../../core/compartido/dominio/xml/filtro-de-xml.js';
import type { LectorDeKml } from '../../aplicacion/puertos/lector-de-kml.js';
import { EsUnKmz, KmlNoValido } from '../../dominio/dibujo/errores-de-archivo.js';
import type { FiguraCruda } from '../../dominio/dibujo/figura-leida.js';
import type { Posicion } from '../../dominio/dibujo/proyeccion.js';
import { textoPlano } from '../../dominio/dibujo/texto-plano.js';

const ESPACIOS_DE_KML = new Set([
  'http://www.opengis.net/kml/2.2',
  'http://earth.google.com/kml/2.0',
  'http://earth.google.com/kml/2.1',
  'http://earth.google.com/kml/2.2',
]);
const ELEMENTO = 1;
const TEXTO = [3, 4];
/** Decimal simple: ni `1e5`, ni `0x10`, ni vacío. */
const DECIMAL = /^[+-]?\d{1,3}(\.\d{1,20})?$/;
const COORDENADA_ILEGIBLE = 'Tiene coordenadas que no se entienden: guárdelo otra vez desde Google Earth.';

/** Una figura mientras se arma: junta las partes de su `Placemark` y lo primero que salga mal. */
type Armado = Pick<FiguraCruda, 'partes' | 'seCerro' | 'problema'>;

const nodosDe = (elemento: Element): Node[] => Array.from(elemento.childNodes as unknown as ArrayLike<Node>);

/** Los hijos que son de KML; los de otros espacios de nombres no existen para el lector. */
const hijosDe = (elemento: Element): Element[] =>
  nodosDe(elemento)
    .filter((n): n is Element => n.nodeType === ELEMENTO)
    .filter((hijo) => ESPACIOS_DE_KML.has(hijo.namespaceURI ?? ''));

const hijosLlamados = (elemento: Element, nombre: string): Element[] =>
  hijosDe(elemento).filter((hijo) => hijo.localName === nombre);

const textoDe = (elemento: Element): string =>
  nodosDe(elemento)
    .filter((n) => TEXTO.includes(n.nodeType))
    .map((n) => n.nodeValue)
    .join('');

/** «longitud,latitud[,altitud]»; la altitud se descarta. */
function posicionDe(tupla: string): Posicion | null {
  const [longitud, latitud, ...resto] = tupla.split(',');
  if (!DECIMAL.test(longitud ?? '') || !DECIMAL.test(latitud ?? '') || resto.length > 1) return null;
  return [Number(longitud), Number(latitud)];
}

/** Las posiciones del `coordinates` de un contorno; nulo si alguna no se entiende. */
function coordenadasDe(contorno: Element): Posicion[] | null {
  const texto = hijosLlamados(contorno, 'coordinates').map(textoDe).join(' ').trim();
  const posiciones = texto === '' ? [] : texto.split(/\s+/).map(posicionDe);
  return posiciones.every((posicion) => posicion !== null) ? posiciones : null;
}

/** El contorno de afuera y después los huecos, cada uno en su `LinearRing`. */
function anillosDe(poligono: Element): (Posicion[] | null)[] {
  return ['outerBoundaryIs', 'innerBoundaryIs'].flatMap((borde) =>
    hijosLlamados(poligono, borde)
      .flatMap((limite) => hijosLlamados(limite, 'LinearRing'))
      .map(coordenadasDe),
  );
}

function agregarPoligono(figura: Armado, poligono: Element): void {
  const anillos = anillosDe(poligono);
  if (anillos.some((anillo) => anillo === null)) figura.problema = COORDENADA_ILEGIBLE;
  else if (hijosLlamados(poligono, 'outerBoundaryIs').length !== 1) figura.problema = 'Tiene un polígono sin contorno.';
  else figura.partes.push(anillos as Posicion[][]);
}

/** Una línea cerrada vale como contorno; una abierta se ofrece cerrar. */
function agregarLinea(figura: Armado, linea: Element): void {
  const posiciones = coordenadasDe(linea);
  if (!posiciones) {
    figura.problema = COORDENADA_ILEGIBLE;
    return;
  }
  const [primero, ultimo] = [posiciones[0], posiciones.at(-1)];
  figura.seCerro ||= primero?.[0] !== ultimo?.[0] || primero?.[1] !== ultimo?.[1];
  figura.partes.push([posiciones]);
}

const GEOMETRIAS: Record<string, (figura: Armado, elemento: Element) => void> = {
  Polygon: agregarPoligono,
  LineString: agregarLinea,
  MultiGeometry: agregarGeometrias,
};

function agregarGeometrias(figura: Armado, contenedor: Element): void {
  for (const hijo of hijosDe(contenedor)) GEOMETRIAS[hijo.localName ?? '']?.(figura, hijo);
}

/** Un `Placemark` sin contorno (un punto) no es un terreno. */
function figuraDe(marca: Element): FiguraCruda | null {
  const figura: Armado = { partes: [], seCerro: false, problema: null };
  agregarGeometrias(figura, marca);
  if (figura.partes.length === 0 && !figura.problema) return null;
  const nombre = hijosLlamados(marca, 'name').map(textoDe).join(' ');
  return { ...figura, nombre: textoPlano(nombre, 80) };
}

/** Un solo recorrido del árbol; el filtro ya limitó la profundidad. */
function figurasDe(contenedor: Element): FiguraCruda[] {
  return hijosDe(contenedor).flatMap((hijo) => {
    if (hijo.localName === 'Placemark') return figuraDe(hijo) ?? [];
    return hijo.localName === 'Document' || hijo.localName === 'Folder' ? figurasDe(hijo) : [];
  });
}

/** El mensaje del analizador copia texto del archivo: se cambia por uno fijo y no se guarda como causa. */
function raizDe(texto: string): Element {
  try {
    const analizador = new DOMParser({ onError: onWarningStopParsing });
    const raiz = analizador.parseFromString(texto, 'text/xml').documentElement;
    if (raiz && raiz.localName === 'kml' && ESPACIOS_DE_KML.has(raiz.namespaceURI ?? '')) return raiz;
  } catch {
    // Cae en el error de abajo.
  }
  throw new KmlNoValido();
}

export class LectorDeKmlConXmldom implements LectorDeKml {
  leer(contenido: Buffer): FiguraCruda[] {
    if (contenido.subarray(0, 2).toString('latin1') === 'PK') throw new EsUnKmz();
    // Lo que ni siquiera empieza como XML se dice como KML, que es lo que la persona creyó subir.
    // Con bytes en cero es otra codificación: eso lo dice el filtro.
    if (!contenido.includes(0) && !contenido.toString('utf8').trimStart().startsWith('<')) throw new KmlNoValido();
    return figurasDe(raizDe(filtrarXml(contenido)));
  }
}
