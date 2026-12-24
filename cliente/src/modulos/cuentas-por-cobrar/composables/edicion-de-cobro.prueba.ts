import { describe, expect, it } from 'vitest';
import {
  hayPagosPorRevisar,
  pagosPedidos,
  pagoVacio,
  problemaDelCobro,
  restantePorCobrar,
  sugerenciasDeRecibido,
  vueltoDelPago,
  vueltoTotal,
  type MedioParaCobrar,
} from './edicion-de-cobro';

const efectivo: MedioParaCobrar = {
  id: 'e',
  nombre: 'Efectivo',
  esEfectivo: true,
  pideReferencia: false,
  esCheque: false,
};
const tarjeta: MedioParaCobrar = {
  id: 't',
  nombre: 'Tarjeta',
  esEfectivo: false,
  pideReferencia: true,
  esCheque: false,
};
const cheque: MedioParaCobrar = { id: 'c', nombre: 'Cheque', esEfectivo: false, pideReferencia: true, esCheque: true };
const medios = [efectivo, tarjeta, cheque];

describe('restante y vuelto', () => {
  it('el restante baja al repartir el cobro en dos medios', () => {
    const pagos = [pagoVacio(1, 'e', 4000), { ...pagoVacio(2, 't', 0), monto: '25.50' }];
    expect(restantePorCobrar(10000, pagos)).toBe(10000 - 4000 - 2550);
    expect(restantePorCobrar(6550, pagos)).toBe(0);
  });

  it('el vuelto es lo recibido menos el monto, y nada si no alcanza', () => {
    const pago = { ...pagoVacio(1, 'e', 4750), recibido: '50' };
    expect(vueltoDelPago(pago)).toBe(250);
    expect(vueltoDelPago({ ...pago, recibido: '40' })).toBeNull();
    expect(vueltoDelPago({ ...pago, recibido: '' })).toBeNull();
  });

  it('sugiere el monto exacto y los billetes que lo cubren, sin repetir', () => {
    expect(sugerenciasDeRecibido(4750)).toEqual([4750, 5000, 10000, 20000]);
    expect(sugerenciasDeRecibido(5000)).toEqual([5000, 10000, 20000]);
    expect(sugerenciasDeRecibido(0)).toEqual([]);
  });
});

describe('qué corregir en el cobro', () => {
  it('pide el medio, el monto, la referencia y el banco del cheque', () => {
    expect(problemaDelCobro([pagoVacio(1, null, 100)], medios)).toMatch(/Elija el medio/);
    expect(problemaDelCobro([pagoVacio(1, 'e', 0)], medios)).toMatch(/cuánto se cobra con Efectivo/);
    expect(problemaDelCobro([pagoVacio(1, 't', 100)], medios)).toMatch(/Tarjeta pide su número de referencia/);
    const sinBanco = { ...pagoVacio(1, 'c', 100), referencia: '123' };
    expect(problemaDelCobro([sinBanco], medios)).toMatch(/banco/);
    expect(problemaDelCobro([{ ...sinBanco, banco: 'Banrural' }], medios)).toBeNull();
  });

  it('avisa si lo recibido en efectivo no alcanza', () => {
    const pago = { ...pagoVacio(1, 'e', 5000), recibido: '20' };
    expect(problemaDelCobro([pago], medios)).toMatch(/no alcanza/);
  });
});

describe('lo que se manda', () => {
  it('solo el efectivo lleva lo recibido y solo el cheque lleva banco', () => {
    const pagos = [
      { ...pagoVacio(1, 'e', 1000), recibido: '20' },
      { ...pagoVacio(2, 't', 500), referencia: ' 9988 ', recibido: '99', banco: 'X' },
      { ...pagoVacio(3, 'c', 700), referencia: '55', banco: ' Banrural ' },
    ];
    expect(pagosPedidos(pagos, medios)).toEqual([
      { medioId: 'e', monto: '10.00', recibido: '20', referencia: null, bancoDelCheque: null },
      { medioId: 't', monto: '5.00', recibido: null, referencia: '9988', bancoDelCheque: null },
      { medioId: 'c', monto: '7.00', recibido: null, referencia: '55', bancoDelCheque: 'Banrural' },
    ]);
  });
});

describe('efectivo mal escrito en el mostrador (5N2)', () => {
  const pago = (cambios: object) => ({ ...pagoVacio(1, 'e', 30000), ...cambios });

  it('una coma decimal no se presenta como que no alcanza', () => {
    const problema = problemaDelCobro([pago({ recibido: '300,00' })], medios);
    expect(problema).toContain('la coma solo separa miles');
    expect(problema).not.toContain('no alcanza');
  });

  it('el monto mal escrito dice qué tiene', () => {
    expect(problemaDelCobro([pago({ monto: '300.001' })], medios)).toContain('2 decimales');
  });
});

describe('«Recibe» que quedó escrito al cambiar de medio', () => {
  const conTarjeta = (recibido: string) => ({ ...pagoVacio(1, 't', 5000), referencia: '123', recibido });

  it.each(['-5', '1.234'])('%s no deja nada por revisar fuera de efectivo', (recibido) => {
    expect(hayPagosPorRevisar([conTarjeta(recibido)], medios)).toBe(false);
    expect(problemaDelCobro([conTarjeta(recibido)], medios)).toBeNull();
    expect(hayPagosPorRevisar([{ ...conTarjeta(recibido), medioId: 'e' }], medios)).toBe(true);
  });

  it('no estorba el vuelto de la fila en efectivo ni da vuelto propio', () => {
    const enEfectivo = { ...pagoVacio(2, 'e', 1000), recibido: '20' };
    expect(vueltoTotal([conTarjeta('-5'), enEfectivo], medios)).toBe(1000);
    expect(vueltoTotal([conTarjeta('100')], medios)).toBeNull();
  });
});
