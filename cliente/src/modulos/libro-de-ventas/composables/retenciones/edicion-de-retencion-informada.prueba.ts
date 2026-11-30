import { describe, expect, it } from 'vitest';
import { documentoEnLista } from '../documentos/documentos.soporte';
import {
  admiteRetencionInformada,
  conClienteInformado,
  conElDocumentoEscogido,
  consultaDeDocumentosDelCliente,
  datosDeRetencionInformada,
  documentosQueAdmiten,
  edicionInformadaAbierta,
  erroresDeRetencionInformada,
  opcionesDeRegla,
  type EdicionDeRetencionInformada,
} from './edicion-de-retencion-informada';

const deDocumento = (): EdicionDeRetencionInformada => ({
  ...edicionInformadaAbierta(),
  clienteId: 'c1',
  documentoId: 'd1',
  regla: 'iva_otro_agente',
  base: '1000.00',
  monto: '150.00',
});

const deSaldoInicial = (): EdicionDeRetencionInformada => ({
  ...deDocumento(),
  origen: 'saldo_inicial',
  documentoId: null,
  referencia: ' A-10 ',
  fecha: '2026-01-15',
});

describe('documentos que se ofrecen', () => {
  it('ofrece facturas y notas de débito, no notas de crédito ni recibos', () => {
    expect(admiteRetencionInformada('factura')).toBe(true);
    expect(admiteRetencionInformada('nota_de_debito')).toBe(true);
    expect(admiteRetencionInformada('nota_de_credito')).toBe(false);
    expect(admiteRetencionInformada('recibo')).toBe(false);
    expect(admiteRetencionInformada('factura_especial_recibida')).toBe(false);
    const lista = [documentoEnLista({ id: 'a' }), documentoEnLista({ id: 'b', tipo: 'recibo' })];
    expect(documentosQueAdmiten(lista).map((d) => d.id)).toEqual(['a']);
  });

  it('busca los vigentes del cliente por serie o número', () => {
    expect(consultaDeDocumentosDelCliente('c1', ' 123 ')).toMatchObject({
      estado: 'vigente',
      clienteId: 'c1',
      texto: '123',
    });
    expect(consultaDeDocumentosDelCliente('c1', ' ')).not.toHaveProperty('texto');
  });

  it('cambiar el cliente borra el documento escogido', () => {
    expect(conClienteInformado(deDocumento(), 'c2')).toMatchObject({ clienteId: 'c2', documentoId: null });
  });

  it('conserva el documento escogido aunque la búsqueda nueva no lo traiga', () => {
    const escogido = documentoEnLista({ id: 'd1' });
    const nuevo = documentoEnLista({ id: 'd2' });
    expect(conElDocumentoEscogido([escogido], [nuevo], 'd1').map((d) => d.id)).toEqual(['d1', 'd2']);
    expect(conElDocumentoEscogido([escogido], [escogido, nuevo], 'd1').map((d) => d.id)).toEqual(['d1', 'd2']);
    expect(conElDocumentoEscogido([escogido], [nuevo], null).map((d) => d.id)).toEqual(['d2']);
  });

  it('ofrece las reglas por nombre', () => {
    const textos = opcionesDeRegla().map((o) => o.texto);
    expect(textos).toEqual([...textos].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })));
    expect(textos).toHaveLength(7);
  });
});

describe('errores antes de enviar', () => {
  it('una retención de un documento completa no tiene errores', () => {
    expect(erroresDeRetencionInformada(deDocumento(), '2026-11-25')).toEqual({});
  });

  it('pide cliente, documento, regla y montos', () => {
    const vacia = edicionInformadaAbierta();
    const errores = erroresDeRetencionInformada(vacia, '2026-11-25');
    expect(Object.keys(errores).sort()).toEqual(['base', 'clienteId', 'documentoId', 'monto', 'regla']);
  });

  it('el monto no puede pasar de la base', () => {
    const errores = erroresDeRetencionInformada({ ...deDocumento(), monto: '1500.00' }, '2026-11-25');
    expect(errores.monto).toContain('base');
  });

  it('de un saldo inicial pide la referencia y la fecha, y la fecha no es futura', () => {
    expect(erroresDeRetencionInformada(deSaldoInicial(), '2026-11-25')).toEqual({});
    const sinDatos = { ...deSaldoInicial(), referencia: ' ', fecha: '' };
    const errores = erroresDeRetencionInformada(sinDatos, '2026-11-25');
    expect(errores.referenciaDeSaldoInicial).toBeDefined();
    expect(errores.fecha).toBeDefined();
    expect(erroresDeRetencionInformada({ ...deSaldoInicial(), fecha: '2026-12-01' }, '2026-11-25').fecha).toContain(
      'posterior',
    );
  });

  it('el porcentaje debe ser un número', () => {
    expect(
      erroresDeRetencionInformada({ ...deDocumento(), porcentaje: 'quince' }, '2026-11-25').porcentaje,
    ).toBeDefined();
    expect(erroresDeRetencionInformada({ ...deDocumento(), porcentaje: '15' }, '2026-11-25')).toEqual({});
  });
});

describe('lo que se manda al servidor', () => {
  it('de un documento manda solo el documento', () => {
    expect(datosDeRetencionInformada(deDocumento())).toEqual({
      documentoId: 'd1',
      clienteId: null,
      referenciaDeSaldoInicial: null,
      fecha: null,
      regla: 'iva_otro_agente',
      base: '1000.00',
      monto: '150.00',
      porcentaje: null,
      motivo: null,
    });
  });

  it('de un saldo inicial manda el cliente, la referencia limpia y la fecha', () => {
    const datos = datosDeRetencionInformada({ ...deSaldoInicial(), porcentaje: '15,5', motivo: ' nota ' });
    expect(datos).toMatchObject({
      documentoId: null,
      clienteId: 'c1',
      referenciaDeSaldoInicial: 'A-10',
      fecha: '2026-01-15',
      porcentaje: '15.5',
      motivo: 'nota',
    });
  });
});
