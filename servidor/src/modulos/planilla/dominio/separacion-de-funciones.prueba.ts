import { describe, expect, it } from 'vitest';
import { participoEnElDescuento } from './separacion-de-funciones.js';

const descuento = { registradoPor: 'registro', pagadoPor: 'pago', entregadoPor: 'entrego' };

describe('participoEnElDescuento', () => {
  it('cuenta a quien registró, pagó o asignó y entregó el efectivo', () => {
    for (const usuario of ['registro', 'pago', 'entrego']) {
      expect(participoEnElDescuento(descuento, usuario)).toBe(true);
    }
  });

  it('otra persona no participó', () => {
    expect(participoEnElDescuento(descuento, 'otra')).toBe(false);
    expect(participoEnElDescuento({ registradoPor: null, pagadoPor: null }, 'otra')).toBe(false);
  });
});
