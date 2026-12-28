import { describe, expect, it } from 'vitest';
import { consecuenciaDeAnularVenta } from './textos-de-salidas';

describe('qué pasa al anular una venta de ganado', () => {
  it('manda desligar antes el documento, porque ligada no se deja anular', () => {
    expect(consecuenciaDeAnularVenta(false)).toContain('pulse antes «Desligar»');
    expect(consecuenciaDeAnularVenta(true)).toMatch(/^Las cabezas vendidas vuelven a sus lotes\./);
  });
});
