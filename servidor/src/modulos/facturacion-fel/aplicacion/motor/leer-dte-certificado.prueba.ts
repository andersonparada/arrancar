import { describe, expect, it } from 'vitest';
import { ivaEnCentavos } from './leer-dte-certificado.js';

describe('el IVA del XML', () => {
  it.each([
    ['120', 12_000],
    ['1.607143', 161],
    ['0.005', 1],
    ['0.0049999999', 0],
    ['0', 0],
  ])('pasa %s a centavos redondeando una sola vez', (texto, centavos) => {
    expect(ivaEnCentavos(texto)).toBe(centavos);
  });
});
