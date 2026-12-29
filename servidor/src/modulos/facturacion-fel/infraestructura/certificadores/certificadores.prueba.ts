import { describe, expect, it } from 'vitest';
import { documentoDePrueba } from '../../pruebas/documentos-de-prueba.js';
import { CertificadorQueTraduce } from '../../pruebas/certificador-que-traduce.js';
import {
  accesoDePrueba,
  envioDePrueba,
  probarContrato,
  respuestaDe,
  transporteQueContesta,
} from '../../pruebas/contrato-de-certificador.soporte.js';
import { compararDte, dteEsperado } from '../../dominio/xml/comparar-dte.js';
import { generarXmlDeDocumento } from '../../dominio/xml/generar-xml.js';
import { leerDte } from '../../dominio/xml/leer-dte.js';
import { LectorDeXmlConXmldom } from '../xml/lector-de-xml.xmldom.js';
import { crearCertificadores } from './indice.js';
import { CertificadorSimulado } from './simulador/certificador-simulado.js';
import type { RespuestaSimulada } from './simulador/transporte-simulado.js';

probarContrato('simulador', (transporte) => new CertificadorSimulado(transporte));
probarContrato('uno que traduce', (transporte) => new CertificadorQueTraduce(transporte));

const documento = documentoDePrueba();
const envio = { referencia: 'ref-1', xml: generarXmlDeDocumento(documento, []), documento };
const leer = (xml: Buffer) => leerDte(new LectorDeXmlConXmldom().leer(xml));

async function emitirEligiendo(respuesta: RespuestaSimulada) {
  const simulador = new CertificadorSimulado();
  simulador.elegirRespuesta('12345679', respuesta);
  const resultado = await simulador.emitir(envio, accesoDePrueba());
  return { simulador, resultado };
}

describe('simulador', () => {
  it('certifica: el XML coincide con lo enviado y repetir la referencia devuelve el original', async () => {
    const { simulador, resultado } = await emitirEligiendo('certifica');
    const otraVez = await simulador.emitir(envio, accesoDePrueba());

    expect(resultado.resultado).toBe('certificado');
    if (resultado.resultado !== 'certificado') return;
    const leido = leer(resultado.xml!);
    expect(compararDte(dteEsperado(documento, []), leido)).toEqual([]);
    expect(leido.certificacion).toMatchObject({ autorizacion: resultado.autorizacion, serie: resultado.serie });
    expect(otraVez).toEqual(resultado);
  });

  it.each([
    ['rechaza', 'rechazado'],
    ['credencial_mala', 'credenciales_invalidas'],
    ['tarda', 'incierto'],
  ] as const)('si se le pide «%s», contesta %s', async (pedido, esperado) => {
    expect((await emitirEligiendo(pedido)).resultado.resultado).toBe(esperado);
  });

  it.each([
    ['se_corta_despues_de_certificar', 'certificado'],
    ['se_corta_antes_de_certificar', 'no_existe'],
    ['rechazo_posterior_de_la_sat', 'rechazado_por_la_sat'],
  ] as const)('con «%s», la consulta dice %s', async (pedido, esperado) => {
    const { simulador } = await emitirEligiendo(pedido);

    expect((await simulador.consultar('ref-1', accesoDePrueba())).resultado).toBe(esperado);
  });

  it('puede devolver un XML distinto o ilegible', async () => {
    const distinto = (await emitirEligiendo('xml_distinto')).resultado;
    const ilegible = (await emitirEligiendo('xml_ilegible')).resultado;

    if (distinto.resultado !== 'certificado' || ilegible.resultado !== 'certificado') throw new Error('sin XML');
    expect(compararDte(dteEsperado(documento, []), leer(distinto.xml!))).toEqual(['granTotal']);
    expect(() => leer(ilegible.xml!)).toThrow();
  });

  it('anula y prueba la conexión', async () => {
    const simulador = new CertificadorSimulado();

    expect((await simulador.anular(envio, accesoDePrueba())).resultado).toBe('certificado');
    expect(await simulador.probarConexion(accesoDePrueba())).toMatchObject({ correcta: true });
  });
});

describe('clasificación de respuestas', () => {
  const conTraductor = (cuerpo: string, estado?: number) => {
    const { transporte, peticiones } = transporteQueContesta(() => respuestaDe(cuerpo, estado));
    return { certificador: new CertificadorQueTraduce(transporte), peticiones };
  };
  const emitir = (cuerpo: string, estado?: number) =>
    conTraductor(cuerpo, estado).certificador.emitir(envioDePrueba, accesoDePrueba());

  it('quien traduce manda su formato y la llave como secreto, y entiende su respuesta', async () => {
    const { certificador, peticiones } = conTraductor('{"uuid":"A-1"}');

    const resultado = await certificador.emitir(envioDePrueba, accesoDePrueba());

    expect(resultado).toMatchObject({ resultado: 'certificado', autorizacion: 'A-1', xml: null });
    expect(peticiones[0]!.cuerpo!.toString()).toBe('{"nuc":{"tipo":"FACT","total":112000}}');
    expect(JSON.stringify(peticiones[0]!.cabeceras)).not.toContain('llave-muy-secreta');
  });

  it('solo rechaza con un código conocido, y depura el mensaje', async () => {
    const rechazo = await emitir('{"codigo":"R1","texto":"llave-muy-secreta\\nmal"}', 400);

    expect(rechazo).toMatchObject({ resultado: 'rechazado', codigo: 'R1', mensaje: '[oculto] mal' });
    expect((await emitir('{"codigo":"C1"}', 401)).resultado).toBe('credenciales_invalidas');
    expect((await emitir('{"codigo":"Z9"}', 400)).resultado).toBe('incierto');
    expect((await emitir('{"uuid":"A-1"}', 302)).resultado).toBe('incierto');
  });

  it('guarda lo que pide Retry-After', async () => {
    expect(await emitir('', 429)).toMatchObject({ resultado: 'incierto', reintentarEnSegundos: 60 });
  });

  it('sin consulta por referencia no llama: queda incierto', async () => {
    const { certificador, peticiones } = conTraductor('{}');

    expect(await certificador.consultar('ref-1', accesoDePrueba())).toMatchObject({ motivo: 'sin_consulta' });
    expect(peticiones).toEqual([]);
  });

  it('el índice ofrece solo lo programado', () => {
    expect([...crearCertificadores(transporteQueContesta(() => respuestaDe('')).transporte).keys()]).toEqual([
      'simulador',
    ]);
  });
});
