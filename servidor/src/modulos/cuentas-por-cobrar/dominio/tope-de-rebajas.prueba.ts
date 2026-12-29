import { describe, expect, it } from 'vitest';
import { exigirQueLaRebajaQuepa } from './tope-de-rebajas.js';

const factura = { facturaCentavos: 50_000, debitosCentavos: 0, rebajasCentavos: 0 };

describe('tope de las rebajas', () => {
  it('no deja pasar de la factura (caso H: un cero de más)', () => {
    expect(() => exigirQueLaRebajaQuepa(factura, 50_000)).not.toThrow();
    expect(() => exigirQueLaRebajaQuepa(factura, 500_000)).toThrow('Q500.00');
  });

  it('cuenta lo ya rebajado y lo que sumaron las notas de débito', () => {
    const rebajada = { ...factura, debitosCentavos: 5_600, rebajasCentavos: 30_000 };
    expect(() => exigirQueLaRebajaQuepa(rebajada, 25_600)).not.toThrow();
    expect(() => exigirQueLaRebajaQuepa(rebajada, 25_601)).toThrow('Q256.00');
    expect(() => exigirQueLaRebajaQuepa({ ...factura, rebajasCentavos: 50_000 }, 1)).toThrow('por completo');
  });
});

describe('el tope de un tratamiento del IVA', () => {
  it('nombra las líneas y no deja pasar de lo suyo, aunque la factura entera dé para más', () => {
    const exentas = { facturaCentavos: 20000, debitosCentavos: 0, rebajasCentavos: 0 };
    expect(() => exigirQueLaRebajaQuepa(exentas, 30000, 'exentas')).toThrow(/las líneas exentas .* Q200\.00/);
    expect(() => exigirQueLaRebajaQuepa(exentas, 20000, 'exentas')).not.toThrow();
  });
});
