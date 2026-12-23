import { describe, expect, it } from 'vitest';
import { fechaDeEfectoDeLaCompra, fechaDeLaFacturaAfectada } from './fecha-de-efecto-de-la-compra.js';

describe('fecha de efecto de una compra', () => {
  it.each([
    { caso: 'anterior al inicio', emision: '2027-01-10', inicio: '2027-02-01', esperada: '2027-02-01' },
    { caso: 'igual al inicio', emision: '2027-02-01', inicio: '2027-02-01', esperada: '2027-02-01' },
    { caso: 'posterior al inicio', emision: '2027-02-15', inicio: '2027-02-01', esperada: '2027-02-15' },
    { caso: 'sin inicio', emision: '2027-01-10', inicio: null, esperada: '2027-01-10' },
  ])('$caso', ({ emision, inicio, esperada }) => {
    expect(fechaDeEfectoDeLaCompra(emision, inicio)).toBe(esperada);
  });

  it.each([
    ['del libro', { documentoId: 'f', fechaEmision: '2026-12-20' }, '2027-02-01'],
    ['del sistema anterior', { documentoId: null, fechaEmision: '2026-12-20' }, '2026-12-20'],
    ['de un evento sin el dato', { fechaEmision: '2026-12-20' }, '2026-12-20'],
  ])('la factura %s se compara con la fecha que le toca', (_, factura, esperada) => {
    expect(fechaDeLaFacturaAfectada(factura, '2027-02-01')).toBe(esperada);
  });
});
