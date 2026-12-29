import { describe, expect, it } from 'vitest';
import { puedeFaltarLaRetencion } from './retencion-por-confirmar.js';

const factura = { origen: 'libro_de_compras', tipo: 'factura', retencionesCentavos: 0 } as const;

describe('retención por confirmar al compensar', () => {
  it('solo se pregunta por una factura del libro sin retención, si la empresa retiene', () => {
    expect(puedeFaltarLaRetencion(factura, true)).toBe(true);
    expect(puedeFaltarLaRetencion(factura, false)).toBe(false);
    expect(puedeFaltarLaRetencion({ ...factura, retencionesCentavos: 100 }, true)).toBe(false);
    expect(puedeFaltarLaRetencion({ ...factura, origen: 'saldo_inicial' }, true)).toBe(false);
  });
});
