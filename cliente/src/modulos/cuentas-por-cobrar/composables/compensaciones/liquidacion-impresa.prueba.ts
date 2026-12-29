import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CompensacionConDetalle } from '../../servicios/tipos-de-compensaciones';
import { ladosImpresos, textoDelAcuerdo } from './liquidacion-impresa';

const compensacion = {
  ...{ fecha: '2027-02-20', monto: '150.00', nombre: 'Don Luis', nit: null },
  ...{ porCobrar: [], porPagar: [] },
} as unknown as CompensacionConDetalle;

beforeEach(() => setActivePinia(createPinia()));

describe('liquidación impresa', () => {
  it('nombra a las dos partes, con su NIT si lo tienen', () => {
    const texto = textoDelAcuerdo(compensacion, { nombre: 'La Finca', nit: '1234567-9' });
    expect(texto).toMatch(/La Finca, NIT .+, y Don Luis, acuerdan/);
    expect(texto).toContain('sin entrega de dinero');
  });

  it('separa lo que debía cada quien', () => {
    expect(ladosImpresos(compensacion, 'La Finca').map(({ titulo }) => titulo)).toEqual([
      'Lo que Don Luis le debía a La Finca',
      'Lo que La Finca le debía a Don Luis',
    ]);
  });
});
