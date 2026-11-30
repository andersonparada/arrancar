import { describe, expect, it } from 'vitest';
import { diferenciasDeConciliacion } from './diferencias.js';
import { itemDeLaFila, itemDelDocumento } from './items-de-conciliacion.js';
import type { DocumentoConciliable, FilaConciliable } from './tipos-de-conciliacion.js';

const documento = (cambios: Partial<DocumentoConciliable> = {}): DocumentoConciliable => ({
  id: 'doc-1',
  tipoDte: 'FACT',
  autorizacionFel: 'AAAA',
  nitEmisor: '576937K',
  nombreEmisor: 'Proveedor',
  serie: 'A',
  numero: '10',
  fechaEmision: '2026-03-10',
  periodo: '2026-03-01',
  fueraDelLibro: false,
  moneda: 'USD',
  totalEnMoneda: '1000.00',
  total: '7700.00',
  iva: '825.00',
  idp: '0.00',
  otrosImpuestos: '0.00',
  ...cambios,
});

const fila = (cambios: Partial<FilaConciliable> = {}): FilaConciliable => ({
  id: 'fila-1',
  autorizacionFel: 'AAAA',
  tipoDte: 'FACT',
  serie: 'A',
  numero: '10',
  fechaEmision: '2026-03-10',
  nitEmisor: '576937K',
  nombreEmisor: 'Proveedor',
  nitReceptor: '1234567',
  moneda: 'USD',
  total: '1000.00',
  iva: '107.14',
  idp: '0.00',
  otrosImpuestos: '0.00',
  estadoSat: 'vigente',
  estado: 'registrado',
  motivoDeBloqueo: null,
  motivoDeDescarte: null,
  ...cambios,
});

describe('diferencias de conciliación con moneda', () => {
  it('un documento en dólares compara su total en dólares y no el IVA en quetzales', () => {
    expect(diferenciasDeConciliacion(documento(), fila())).toEqual([]);
  });

  it('un total distinto en la moneda del documento sí se informa', () => {
    expect(diferenciasDeConciliacion(documento(), fila({ total: '999.00' }))).toEqual([
      { campo: 'total', arrancar: '1000.00', sat: '999.00' },
    ]);
  });

  it('monedas distintas se informan con su moneda', () => {
    const resultado = diferenciasDeConciliacion(documento(), fila({ moneda: 'GTQ', total: '1000.00' }));

    expect(resultado).toEqual([
      { campo: 'total', arrancar: '1000.00', sat: '1000.00', monedaArrancar: 'USD', monedaSat: 'GTQ' },
    ]);
  });

  it('en quetzales se siguen comparando los cuatro montos', () => {
    const enQuetzales = documento({ moneda: 'GTQ', totalEnMoneda: '1120.00', total: '1120.00', iva: '120.00' });

    const resultado = diferenciasDeConciliacion(enQuetzales, fila({ moneda: 'GTQ', total: '1120.00', iva: '119.00' }));

    expect(resultado).toEqual([{ campo: 'iva', arrancar: '120.00', sat: '119.00' }]);
  });
});

describe('la moneda de las líneas de conciliación', () => {
  it('la línea de un DTE en dólares lleva su moneda y su IVA en la misma', () => {
    const item = itemDeLaFila(fila(), null);

    expect(item).toMatchObject({ moneda: 'USD', monedaDelIva: 'USD', total: '1000.00' });
  });

  it('la línea de un documento en dólares muestra su total en dólares y su IVA en quetzales', () => {
    const item = itemDelDocumento(documento({ total: '7800.00', totalEnMoneda: '1000.00' }), null);

    expect(item).toMatchObject({ moneda: 'USD', monedaDelIva: 'GTQ', total: '1000.00' });
  });
});
