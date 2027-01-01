import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LineaDeOrden } from '../../servicios/ordenes.api';
import type { FacturaPorLigar } from '../../servicios/facturas.api';
import {
  cantidadSugerida,
  datosDeLiga,
  etiquetaDelMonto,
  faltantesDeLiga,
  ligaNueva,
  precioQueResulta,
} from './edicion-de-liga';
import { facturaQueCobra, hayPorAceptar, nombreDeDocumento, textoDeDiferencia } from './textos-del-cotejo';

const linea = { id: 'urea', cantidad: '40.0000', recibida: '38.0000', facturada: '0.0000' } as LineaDeOrden;
const documento: FacturaPorLigar = {
  ...{ documentoId: 'f', tipo: 'factura', numero: 'A-1', fecha: '2027-03-10', moneda: 'GTQ' },
  lineas: [{ lineaId: 'l', numero: 1, descripcion: 'Urea', total: '11800.00', libre: '11800.00', recibidoDirecto: {} }],
};
const nota = { ...documento, tipo: 'nota_de_credito' };
const contexto = { ordenId: 'o', claveDeIdempotencia: 'c' };

describe('ligar una factura', () => {
  it('sugiere lo que llegó y no se ha facturado, o lo que falta de lo pedido', () => {
    expect(cantidadSugerida(linea)).toBe('38');
    expect(cantidadSugerida({ ...linea, recibida: '0.0000' })).toBe('40');
    expect(cantidadSugerida({ ...linea, facturada: '40.0000' })).toBe('');
  });

  it('suma lo recibido directo que aún no se liga: 24 por la orden y 16 directos son 40', () => {
    const conDirecto = { ...linea, recibida: '24.0000' };
    const directa = { ...documento, lineas: [{ ...documento.lineas[0]!, recibidoDirecto: { urea: '16.0000' } }] };

    expect(ligaNueva(directa, [conDirecto]).renglones[0]!.cantidad).toBe('40');
    expect(cantidadSugerida(conDirecto, null)).toBe('');
  });

  it('dice el precio que resulta de repartir el monto entre la cantidad', () => {
    expect(precioQueResulta('11424.00', '40')).toBe(285.6);
    expect(precioQueResulta('100.00', '3')).toBe(33.33);
    expect(precioQueResulta('100.00', '')).toBeNull();
    expect(precioQueResulta('abc', '3')).toBeNull();
  });

  it('dice en qué moneda va el monto cuando la factura no es en quetzales', () => {
    expect(etiquetaDelMonto('GTQ')).toBe('Monto que le toca, con IVA');
    expect(etiquetaDelMonto('USD')).toBe('Monto que le toca, con IVA, en USD');
  });

  it('con una sola cosa de cada lado ya viene puesta', () => {
    expect(ligaNueva(documento, [linea]).renglones[0]).toMatchObject({ lineaDeOrdenId: 'urea', cantidad: '38' });
    expect(ligaNueva(nota, [linea]).renglones[0]!.cantidad).toBe('');
    expect(ligaNueva(documento, [linea, { ...linea, id: 'otra' }]).renglones[0]!.lineaDeOrdenId).toBe('');
  });

  it('pide a qué corresponde, la cantidad y si se lo van a reponer', () => {
    const sinNada = ligaNueva(documento, [linea, { ...linea, id: 'otra' }]);
    const devolucion = ligaNueva(nota, [linea]);
    devolucion.renglones[0]!.cantidad = '2';

    expect(faltantesDeLiga(sinNada, 'factura')).toHaveProperty('partes');
    expect(faltantesDeLiga(devolucion, 'nota_de_credito')).toHaveProperty(['repone.l']);
    expect(faltantesDeLiga(ligaNueva(nota, [linea]), 'nota_de_credito')).toEqual({});
  });

  it('manda cero en una nota por precio y la reposición solo en devoluciones', () => {
    const porPrecio = datosDeLiga(ligaNueva(nota, [linea]), { ...contexto, tipo: 'nota_de_credito' });
    const devolucion = ligaNueva(nota, [linea]);
    devolucion.renglones[0]!.cantidad = '2';
    devolucion.renglones[0]!.repone = 'si';

    expect(porPrecio.partes[0]).toMatchObject({ cantidad: '0', total: null, repone: null });
    expect(datosDeLiga(devolucion, { ...contexto, tipo: 'nota_de_credito' }).partes[0]!.repone).toBe(true);
  });
});

describe('lo que dice el cotejo', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('nombra la diferencia, con su monto solo si se ve', () => {
    const base = { clase: 'cantidad' as const, aceptada: false };

    expect(textoDeDiferencia({ ...base, monto: null }, 'GTQ')).toBe('Cobraron más de lo que llegó');
    expect(textoDeDiferencia({ ...base, monto: '590.00' }, 'GTQ')).toContain('590');
    expect(hayPorAceptar([{ ...base, monto: null }])).toBe(true);
  });

  it('acepta con la factura, no con la nota', () => {
    const deNota = {
      ligaId: '1',
      documentoId: 'n',
      tipo: 'nota_de_credito',
      numero: 'N-1',
      fecha: '',
      partes: [],
      porLigarEnBodega: false,
    };
    const deFactura = { ...deNota, documentoId: 'f', tipo: 'factura', numero: 'A-1' };

    expect(facturaQueCobra([deNota, deFactura])?.documentoId).toBe('f');
    expect(nombreDeDocumento(deNota)).toBe('Nota de crédito N-1');
  });
});
