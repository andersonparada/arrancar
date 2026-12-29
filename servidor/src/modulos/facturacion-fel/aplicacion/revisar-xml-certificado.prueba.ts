import { describe, expect, it } from 'vitest';
import { generarXmlDeDocumento } from '../dominio/xml/generar-xml.js';
import { certificarDeMentira } from '../infraestructura/certificadores/simulador/certificacion-simulada.js';
import { LectorDeXmlConXmldom } from '../infraestructura/xml/lector-de-xml.xmldom.js';
import { documentoDePrueba } from '../pruebas/documentos-de-prueba.js';
import { revisarXmlCertificado } from './revisar-xml-certificado.js';

const documento = documentoDePrueba();
const certificado = certificarDeMentira(generarXmlDeDocumento(documento, []), 'referencia');
const revisar = (de: string, a: string) =>
  revisarXmlCertificado(new LectorDeXmlConXmldom(), {
    xml: Buffer.from(certificado.xml.replace(de, a)),
    documento,
    frases: [],
    autorizacion: null,
  });

describe('revisión del XML certificado', () => {
  it('acepta lo que dio el certificador', () => {
    expect(revisar('', '')).toHaveProperty('certificacion.autorizacion', certificado.autorizacion);
  });

  it('el nombre del receptor distinto solo avisa; una frase de más no coincide', () => {
    expect(revisar('NombreReceptor="Cliente de Prueba"', 'NombreReceptor="CLIENTE, DE PRUEBA"')).toMatchObject({
      certificacion: { autorizacion: certificado.autorizacion },
      avisos: ['El nombre del receptor no es el que se envió.'],
    });
    const frase = '<dte:Frases><dte:Frase TipoFrase="1" CodigoEscenario="1"/></dte:Frases><dte:Items>';
    expect(revisar('<dte:Items>', frase)).toEqual({ motivo: 'no_coincide', campos: ['frases'] });
  });

  it.each([
    ['una autorización que no es UUID', certificado.autorizacion, 'ABC-123'],
    ['una fecha que no se entiende', '2000-01-01T00:00:00-06:00', 'ayer'],
    ['una fecha imposible', '2000-01-01T00:00:00-06:00', '2000-13-45T00:00:00-06:00'],
    ['una serie vacía', `Serie="${certificado.serie}"`, 'Serie=""'],
    ['un número vacío', `Numero="${certificado.numero}"`, 'Numero=""'],
  ])('con %s es ilegible: la base no lo podría guardar', (_caso, de, a) => {
    expect(revisar(de, a)).toEqual({ motivo: 'ilegible' });
  });
});
