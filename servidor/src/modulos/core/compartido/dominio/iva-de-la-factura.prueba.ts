import { describe, expect, it } from 'vitest';
import { aCentavosDesdeMillonesimas, ivaDeLaLineaEnMillonesimas } from './iva-de-la-factura.js';

const ivaDe = (...lineas: number[]) =>
  aCentavosDesdeMillonesimas(lineas.reduce((suma, total) => suma + ivaDeLaLineaEnMillonesimas(total), 0n));

describe('el IVA incluido en una factura', () => {
  it('es el 12 % sobre la base', () => {
    expect(ivaDe(112_000)).toBe(12_000);
    expect(ivaDe(1_500)).toBe(161);
  });

  it('se redondea una sola vez: tres líneas de Q5.00 dan Q1.61, no Q1.62', () => {
    expect(ivaDe(500, 500, 500)).toBe(161);
    expect(ivaDe(500) * 3).toBe(162);
  });
});
