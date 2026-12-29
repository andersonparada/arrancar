import { describe, expect, it } from 'vitest';
import { documentoDePrueba, lineaDePrueba, ORIGEN_DE_PRUEBA } from '../../pruebas/documentos-de-prueba.js';
import { avisosDeCertificacion, compararDte, dteEsperado } from '../../dominio/xml/comparar-dte.js';
import { comprobarEstructura } from '../../dominio/xml/comprobar-estructura.js';
import { ANULACION } from '../../dominio/xml/estructura.js';
import { generarXmlDeAnulacion, generarXmlDeDocumento } from '../../dominio/xml/generar-xml.js';
import { leerDte } from '../../dominio/xml/leer-dte.js';
import { LectorDeXmlConXmldom } from './lector-de-xml.xmldom.js';

const lector = new LectorDeXmlConXmldom();
const leer = (xml: string) => leerDte(lector.leer(Buffer.from(xml)));

const documento = documentoDePrueba({
  lineas: [lineaDePrueba({ descripcion: 'Maíz <b> & "fino"\n\tsegunda ]]>' })],
});
const FRASES = [{ tipo: 1, escenario: 1 }];
const xml = generarXmlDeDocumento(documento, FRASES);
const cambiar = (de: string, a: string) => leer(xml.replace(de, a));

const AUTORIZACION = ORIGEN_DE_PRUEBA.autorizacion;
const certificado = xml
  .replace(
    '</dte:DatosEmision>',
    `</dte:DatosEmision><dte:Certificacion><dte:NITCertificador>76543218</dte:NITCertificador>` +
      `<dte:NombreCertificador>Simulador</dte:NombreCertificador>` +
      `<dte:NumeroAutorizacion Numero="489574202" Serie="9F8A6B5C">${AUTORIZACION}</dte:NumeroAutorizacion>` +
      `<dte:FechaHoraCertificacion>2027-01-04T10:15:02-06:00</dte:FechaHoraCertificacion></dte:Certificacion>`,
  )
  .replace('</dte:SAT>', '<dte:Adenda><x>1</x></dte:Adenda></dte:SAT>')
  .replace(
    '</dte:GTDocumento>',
    '<ds:Signature xmlns:ds="http://www.w3.org/2000/09/xmldsig#"><ds:SignedInfo/></ds:Signature></dte:GTDocumento>',
  );

describe('lectura y comparación del DTE', () => {
  it('ida y vuelta: lo escrito se lee y coincide con el documento', () => {
    expect(compararDte(dteEsperado(documento, FRASES), leer(xml))).toEqual([]);
    expect(leer(xml).certificacion).toBeNull();
  });

  it('en una nota compara la autorización de la factura que corrige', () => {
    const nota = documentoDePrueba({ tipoDte: 'NCRE', notaSobre: ORIGEN_DE_PRUEBA });
    const leido = leer(generarXmlDeDocumento(nota, []));

    expect(compararDte(dteEsperado(nota, []), leido)).toEqual([]);
    expect(leido.autorizacionDeOrigen).toBe(AUTORIZACION);
  });

  it('la autorización de origen se compara sin distinguir mayúsculas', () => {
    const nota = documentoDePrueba({ tipoDte: 'NCRE', notaSobre: ORIGEN_DE_PRUEBA });
    const minusculas = generarXmlDeDocumento(nota, []).replace(AUTORIZACION, AUTORIZACION.toLowerCase());

    expect(compararDte(dteEsperado(nota, []), leer(minusculas))).toEqual([]);
  });

  it.each([
    ['el impuesto de la línea', /<dte:Impuesto>.*?<\/dte:Impuesto>/],
    ['el total del impuesto', /<dte:TotalImpuesto [^>]*\/>/],
  ])('rechaza repetido %s', (_, patron) => {
    const repetido = xml.replace(patron, (uno) => uno + uno.replace('120.000000', '999.000000'));

    expect(repetido).not.toBe(xml);
    expect(() => leer(repetido)).toThrow('falta o está repetido');
  });

  it.each([
    ['en la línea', '>IVA</dte:NombreCorto>', '>OTRO</dte:NombreCorto>'],
    ['en el total', 'NombreCorto="IVA"', 'NombreCorto="OTRO"'],
  ])('rechaza otro impuesto %s', (_, de, a) => {
    expect(() => cambiar(de, a)).toThrow('solo admite IVA');
  });

  it('rechaza dos referencias al documento de origen', () => {
    const nota = documentoDePrueba({ tipoDte: 'NCRE', notaSobre: ORIGEN_DE_PRUEBA });
    const doble = generarXmlDeDocumento(nota, []).replace(/<dte:Complemento .*?<\/dte:Complemento>/, '$&$&');

    expect(() => leer(doble)).toThrow('más de una referencia');
  });

  it('una anulación ya certificada cumple su estructura', () => {
    const anulacion = generarXmlDeAnulacion({
      autorizacion: AUTORIZACION,
      nitDelEmisor: '12345679',
      idDelReceptor: '76543218',
      emitidoEn: '2027-01-04T10:15:00-06:00',
      anuladoEn: '2027-01-05T09:00:00-06:00',
      motivo: 'Venta cancelada',
    }).replace(
      '</dte:AnulacionDTE>',
      '<dte:Certificacion><dte:NITCertificador>76543218</dte:NITCertificador>' +
        '<dte:NombreCertificador>Simulador</dte:NombreCertificador>' +
        '<dte:FechaHoraCertificacion>2027-01-05T09:00:02-06:00</dte:FechaHoraCertificacion>' +
        '</dte:Certificacion></dte:AnulacionDTE>',
    );

    expect(() => comprobarEstructura(lector.leer(Buffer.from(anulacion)), ANULACION)).not.toThrow();
  });

  it('lee el certificado, sin mirar la firma ni la adenda, y coincide', () => {
    const leido = leer(certificado);

    expect(compararDte(dteEsperado(documento, FRASES), leido)).toEqual([]);
    expect(leido.certificacion).toMatchObject({ autorizacion: AUTORIZACION, serie: '9F8A6B5C' });
    expect(avisosDeCertificacion(leido.certificacion!)).toEqual([]);
    expect(avisosDeCertificacion({ ...leido.certificacion!, serie: 'X', numero: '1' })).toHaveLength(2);
  });

  it('señala un NIT ajeno y un IVA distinto', () => {
    const ajeno = cambiar('NITEmisor="12345679"', 'NITEmisor="76543218"');
    const iva = cambiar('TotalMontoImpuesto="120.000000"', 'TotalMontoImpuesto="120.000001"');

    expect(compararDte(dteEsperado(documento, FRASES), ajeno)).toEqual(['nitDelEmisor']);
    expect(compararDte(dteEsperado(documento, FRASES), iva)).toEqual(['totalDeIva']);
  });

  it('señala una frase, una base gravable o un abono distintos', () => {
    const cambiaria = documentoDePrueba({
      tipoDte: 'FCAM',
      abonos: [{ numero: 1, venceEl: '2027-02-04', montoCentavos: 72_000 }],
    });
    const abonos = generarXmlDeDocumento(cambiaria, []).replace('>720.00<', '>700.00<');
    const frase = cambiar('CodigoEscenario="1"', 'CodigoEscenario="2"');
    const gravable = cambiar('>1000.000000</dte:MontoGravable>', '>999.000000</dte:MontoGravable>');

    expect(compararDte(dteEsperado(documento, FRASES), frase)).toEqual(['frases']);
    expect(compararDte(dteEsperado(documento, FRASES), gravable)).toEqual(['lineas.0.montoGravable']);
    expect(compararDte(dteEsperado(cambiaria, []), leer(abonos))).toEqual(['abonos']);
  });

  it('el mismo valor escrito de otra forma no es diferencia', () => {
    const corto = cambiar('<dte:GranTotal>1120.00<', '<dte:GranTotal>1120<');

    expect(compararDte(dteEsperado(documento, FRASES), corto)).toEqual([]);
  });

  it.each([
    ['un elemento repetido', '</dte:GranTotal>', '</dte:GranTotal><dte:GranTotal>1</dte:GranTotal>'],
    ['un elemento desconocido', '</dte:Totales>', '<dte:Otro/></dte:Totales>'],
    ['un atributo desconocido', 'Version="0.1"', 'Version="0.1" extra="1"'],
    ['un atributo repetido', 'Version="0.1"', 'Version="0.1" Version="0.2"'],
    ['un espacio de nombres ajeno', '</dte:Totales>', '<x:a xmlns:x="urn:x"/></dte:Totales>'],
    ['un XML mal formado', '</dte:SAT>', ''],
    ['una entidad sin declarar', 'Cliente de Prueba', '&nbsp;'],
  ])('rechaza %s', (_, de, a) => {
    expect(() => cambiar(de, a)).toThrow(expect.objectContaining({ codigo: 'xml_de_dte_no_valido' }));
  });

  it('el filtro previo corta el DOCTYPE antes de analizar', () => {
    const conDoctype = xml.replace('?>', '?><!DOCTYPE x [<!ENTITY a "b">]>');

    expect(() => leer(conDoctype)).toThrow(expect.objectContaining({ codigo: 'xml_no_aceptado' }));
  });
});
