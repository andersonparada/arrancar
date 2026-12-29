import { describe, expect, it } from 'vitest';
import { consecuenciaDeAnularVenta, avisoDeAnulada } from './textos-de-salidas';

describe('qué pasa al anular una venta de ganado', () => {
  it('manda desligar antes el documento, porque ligada no se deja anular', () => {
    expect(consecuenciaDeAnularVenta(false)).toContain('pulse antes «Desligar»');
    expect(consecuenciaDeAnularVenta(true)).toMatch(/^Las cabezas vendidas vuelven a sus lotes\./);
  });
});

describe('el aviso tras anular', () => {
  it('habla de cabezas cuando fue de lotes y de animales cuando fue con arete', () => {
    expect(avisoDeAnulada('Venta 1', 'venta', true)).toBe('Venta 1 anulada: las cabezas volvieron a sus lotes.');
    expect(avisoDeAnulada('Compra 1', 'compra', true)).not.toContain('animales');
    expect(avisoDeAnulada('Compra 1', 'compra', false)).toContain('animales');
  });
});
