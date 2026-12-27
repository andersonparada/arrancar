import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Documento } from '../../servicios/documentos.api';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import { datosDeDevolucion, devolucionNueva, entradasDeLaFactura, erroresDeDevolucion } from './edicion-de-nota';
import { entradasDeSaldos } from './destinos-de-la-nota';

const nota = { lineaId: 'n1', numeroDeLinea: 1, documento: 'NC-5', pendiente: '80.00' } as LineaPorRecibir;

const recepcion = (datos: Partial<Documento>): Documento =>
  ({
    id: 'r1',
    clase: 'recepcion_de_compra',
    estado: 'vigente',
    fecha: '2026-11-10',
    bodegaNombre: 'Principal',
    documentoDeCompraId: 'f1',
    renglones: [
      {
        movimientoId: 'm1',
        articuloNombre: 'Concentrado',
        articuloCodigo: 'CON',
        loteCodigo: null,
        cantidad: '10.0000',
        unidadBaseNombre: 'Libra',
      },
    ],
    ...datos,
  }) as Documento;

beforeEach(() => setActivePinia(createPinia()));

describe('devolución a proveedor', () => {
  it('ofrece solo las entradas vigentes de la factura de la nota', () => {
    const entradas = entradasDeLaFactura(
      [recepcion({}), recepcion({ id: 'r2', documentoDeCompraId: 'otra' }), recepcion({ id: 'r3', estado: 'anulado' })],
      'f1',
    );
    expect(entradas.map((e) => e.movimientoId)).toEqual(['m1']);
    expect(entradasDeLaFactura([recepcion({})], null)).toEqual([]);
  });

  it('manda solo las entradas con cantidad escrita', () => {
    const entradas = entradasDeLaFactura([recepcion({})], 'f1');
    const edicion = devolucionNueva(nota, [...entradas, { ...entradas[0]!, movimientoId: 'm2' }], '2026-11-23');
    edicion.filas[0]!.devolver = '4';
    expect(datosDeDevolucion(edicion).renglones).toEqual([
      { movimientoDeEntradaId: 'm1', cantidad: '4', unidadId: null },
    ]);
  });

  it('pide al menos una cantidad y no deja devolver más de lo que entró', () => {
    const entradas = entradasDeLaFactura([recepcion({})], 'f1');
    const edicion = devolucionNueva(nota, entradas, '2026-11-23');
    expect(erroresDeDevolucion(edicion).filas).toMatch(/al menos una entrada/);
    edicion.filas[0]!.devolver = '11';
    expect(erroresDeDevolucion(edicion)['filas.0']).toMatch(/más de lo que entró/);
    edicion.filas[0]!.devolver = '10';
    expect(erroresDeDevolucion(edicion)).toEqual({});
  });
});

describe('devolución de mercadería del saldo inicial', () => {
  const saldo = entradasDeSaldos([
    {
      ...{ movimientoId: 's1', articuloNombre: 'Urea', articuloCodigo: 'U', unidadBaseNombre: 'Libra' },
      ...{ loteCodigo: null, bodegaId: 'b1', bodegaNombre: 'Principal', fecha: '2026-01-01' },
      ...{ quedan: '60.0000', costo: null },
    },
  ]);

  it('pide el monto de la nota, lo propone y lo manda', () => {
    const edicion = devolucionNueva(nota, saldo, '2026-11-23');
    edicion.filas[0]!.devolver = '10';
    expect(datosDeDevolucion(edicion).montoDeLaNota).toBe('80.00');
    edicion.montoDeLaNota = '81';
    expect(erroresDeDevolucion(edicion).montoDeLaNota).toMatch(/solo puede rebajar/);
  });

  it('no se mezcla con lo recibido; con solo lo recibido no manda monto', () => {
    const recibida = entradasDeLaFactura([recepcion({})], 'f1');
    const edicion = devolucionNueva(nota, [...recibida, ...saldo], '2026-11-23');
    edicion.filas[0]!.devolver = '1';
    expect(datosDeDevolucion(edicion).montoDeLaNota).toBeUndefined();
    edicion.filas[1]!.devolver = '1';
    expect(erroresDeDevolucion(edicion).filas).toMatch(/No mezcle/);
  });
});
