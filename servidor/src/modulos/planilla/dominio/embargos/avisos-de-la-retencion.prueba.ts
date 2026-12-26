import { describe, expect, it } from 'vitest';
import { TEXTOS_TRAS_PAGAR } from './avisos-de-la-retencion.js';

describe('avisos con el pago ya registrado', () => {
  it('no dicen «no pague»: dicen qué hacer con el pago hecho', () => {
    for (const texto of [TEXTOS_TRAS_PAGAR.alimentos_posteriores, TEXTOS_TRAS_PAGAR.otra_orden_de_alimentos]) {
      expect(texto).not.toContain('no pague');
      expect(texto).toContain('anule el pago');
    }
    expect(TEXTOS_TRAS_PAGAR.otra_orden_de_alimentos).toContain('a los dos juzgados');
  });
});
