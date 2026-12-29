import { describe, expect, it } from 'vitest';
import { KmlNoValido } from '../../dominio/dibujo/errores-de-archivo.js';
import { LectorDeKmlConXmldom } from './lector-de-kml.xmldom.js';

const lector = new LectorDeKmlConXmldom();
const leer = (texto: string) => lector.leer(Buffer.from(texto, 'utf8'));
const kml = (cuerpo: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>${cuerpo}</Document></kml>`;
const CUADRO = '-90.5,14.6,0 -90.499,14.6,0 -90.499,14.601,0 -90.5,14.601,0 -90.5,14.6,0';
const poligono = (coordenadas = CUADRO) =>
  `<Polygon><outerBoundaryIs><LinearRing><coordinates>${coordenadas}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
const marca = (geometria: string, nombre = 'Lote') => `<Placemark><name>${nombre}</name>${geometria}</Placemark>`;

describe('lector de KML', () => {
  it('toma los polígonos con su nombre, dentro de carpetas y sin la altitud', () => {
    const [figura, ...otras] = leer(kml(`<Folder>${marca(poligono(), '  La  Vega ')}</Folder>`));

    expect(otras).toEqual([]);
    expect(figura).toMatchObject({ nombre: 'La Vega', seCerro: false, problema: null });
    expect(figura!.partes[0]![0]![1]).toEqual([-90.499, 14.6]);
  });

  it('junta las partes de MultiGeometry, con sus huecos, y ofrece cerrar una línea abierta', () => {
    const hueco = `<innerBoundaryIs><LinearRing><coordinates>${CUADRO}</coordinates></LinearRing></innerBoundaryIs>`;
    const conHueco = poligono().replace('</Polygon>', `${hueco}</Polygon>`);
    const linea = '<LineString><coordinates>-90.4,14.6 -90.39,14.6 -90.39,14.61</coordinates></LineString>';
    const [figura] = leer(kml(marca(`<MultiGeometry>${conHueco}${linea}</MultiGeometry>`)));

    expect(figura!.partes.map((parte) => parte.length)).toEqual([2, 1]);
    expect(figura!.seCerro).toBe(true);
  });

  it('salta enlaces, descripciones, puntos y elementos de otro espacio de nombres, sin salir a internet', () => {
    const ruido =
      '<NetworkLink><Link><href>http://169.254.169.254/x.kml</href></Link></NetworkLink>' +
      '<Placemark><Point><coordinates>-90,14</coordinates></Point></Placemark>' +
      `<otro:Folder xmlns:otro="urn:otro">${marca(poligono())}</otro:Folder>`;

    expect(leer(kml(ruido))).toEqual([]);
  });

  it.each(['0x10,14.6', '-90.5,1e5', ',14.6', '-90.5', 'NaN,14', '-90.5,14.6,1,2'])(
    'no lee «%s» como coordenada',
    (mala) => {
      const [figura] = leer(kml(marca(poligono(`${mala} -90.499,14.6 -90.499,14.601`))));

      expect(figura!.problema).toMatch(/no se entienden/);
    },
  );

  it.each([
    ['DOCTYPE', '<!DOCTYPE kml [<!ENTITY a "b">]><kml xmlns="http://www.opengis.net/kml/2.2"/>', /DOCTYPE/],
    ['31 niveles', kml(`${'<Folder>'.repeat(29)}${'</Folder>'.repeat(29)}`), /niveles/],
    ['más de 1 MB', kml(' '.repeat(1024 * 1024)), /1 MB/],
    ['un KMZ renombrado', 'PK\u0003\u0004resto', /KMZ/],
    ['otra raíz', '<gpx xmlns="http://www.topografix.com/GPX/1/1"/>', /KML bien formado/],
    ['un KML sin espacio de nombres', '<kml><Document/></kml>', /KML bien formado/],
  ])('rechaza %s', (_, texto, mensaje) => {
    expect(() => leer(texto)).toThrow(mensaje);
  });

  it('un archivo que ni empieza como XML se dice como KML, no como «archivo XML»', () => {
    expect(() => leer('punto;x;y\n1;500000;1600000')).toThrow(KmlNoValido);
  });

  it('rechaza UTF-16', () => {
    expect(() => lector.leer(Buffer.from(`\uFEFF${kml('')}`, 'utf16le'))).toThrow(/UTF-8/);
  });

  it('el error de un archivo mal formado no repite nada del archivo ni trae causa', () => {
    const secreto = 'SECRETO'.repeat(100);
    try {
      leer(kml(`<Placemark a="${secreto}" a="${secreto}"/>`));
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).not.toContain('SECRETO');
      expect((error as Error).cause).toBeUndefined();
    }
  });
});
