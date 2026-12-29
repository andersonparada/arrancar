import { describe, expect, it } from 'vitest';
import { filtrarXml, TOPES_DE_XML, XmlNoAceptado } from './filtro-de-xml.js';

const de = (texto: string) => Buffer.from(texto, 'utf8');
const DECLARACION = '<?xml version="1.0" encoding="UTF-8"?>';

describe('filtro previo de XML', () => {
  it('acepta un documento corriente, con comentarios, CDATA y «>» en un atributo', () => {
    const texto = `${DECLARACION}<a x="1>0"><!-- <!DOCTYPE --><b/><c><![CDATA[<?x ?>]]></c></a>`;

    expect(filtrarXml(de(texto))).toBe(texto);
    expect(filtrarXml(de(`\uFEFF${texto}`))).toBe(texto);
  });

  it.each([
    ['DOCTYPE', '<!DOCTYPE a [<!ENTITY x "y">]><a/>'],
    ['ENTITY suelta', '<a><!ENTITY x "y"></a>'],
    ['otra instrucción', `${DECLARACION}<?xml-stylesheet href="x"?><a/>`],
    ['otra codificación declarada', '<?xml version="1.0" encoding="ISO-8859-1"?><a/>'],
    ['un comentario sin cerrar', '<a><!-- </a>'],
    ['ningún elemento', 'texto suelto'],
  ])('rechaza %s', (_caso, texto) => {
    expect(() => filtrarXml(de(texto))).toThrow(XmlNoAceptado);
  });

  it('rechaza UTF-16, con y sin marca de orden de bytes, y bytes que no son UTF-8', () => {
    const sinMarca = Buffer.from('<a/>', 'utf16le');
    const conMarca = Buffer.concat([Buffer.from([0xff, 0xfe]), sinMarca]);

    for (const contenido of [sinMarca, conMarca, Buffer.from([0x3c, 0x61, 0xe1, 0x2f, 0x3e])]) {
      expect(() => filtrarXml(contenido)).toThrow('UTF-8');
    }
  });

  it('pone tope al tamaño, a los niveles y a los elementos', () => {
    const grande = de(`<a>${'x'.repeat(TOPES_DE_XML.bytes)}</a>`);
    const hondo = de('<a>'.repeat(31) + '</a>'.repeat(31));
    const ancho = de(`<a>${'<b/>'.repeat(TOPES_DE_XML.elementos)}</a>`);

    expect(() => filtrarXml(grande)).toThrow('1 MB');
    expect(() => filtrarXml(hondo)).toThrow('niveles');
    expect(() => filtrarXml(ancho)).toThrow('elementos');
  });
});
