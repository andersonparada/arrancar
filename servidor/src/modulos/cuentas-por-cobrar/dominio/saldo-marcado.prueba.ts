import { describe, expect, it } from 'vitest';
import { repartirElSobrante, tocaElSaldoMarcado } from './saldo-marcado.js';

const reparto = (sobrante: number, destino: 'entregar' | 'a_favor', marcadoCentavos: number) =>
  repartirElSobrante(sobrante, destino, { cobradoCentavos: 33600, marcadoCentavos });

describe('el reparto del sobrante con saldo marcado', () => {
  it('sin marca se entrega o queda a favor como se pidió', () => {
    expect(reparto(11200, 'entregar', 0)).toEqual({
      ...{ entregadoCentavos: 11200, aFavorCentavos: 0, heredadoCentavos: 0 },
    });
    expect(reparto(11200, 'a_favor', 0).heredadoCentavos).toBe(0);
  });

  it('pagada solo con saldo marcado, todo vuelve a favor y conserva la marca', () => {
    expect(reparto(11200, 'entregar', 33600)).toEqual({
      ...{ entregadoCentavos: 0, aFavorCentavos: 11200, heredadoCentavos: 11200 },
    });
  });

  it('en una compra mixta cuenta primero el dinero real', () => {
    expect(reparto(22400, 'entregar', 22400)).toEqual({
      ...{ entregadoCentavos: 11200, aFavorCentavos: 11200, heredadoCentavos: 11200 },
    });
    expect(reparto(11200, 'a_favor', 22400)).toEqual({
      ...{ entregadoCentavos: 0, aFavorCentavos: 11200, heredadoCentavos: 0 },
    });
  });

  it('sin sobrante no reparte nada', () => {
    expect(repartirElSobrante(0, null, { cobradoCentavos: 0, marcadoCentavos: 100 }).aFavorCentavos).toBe(0);
  });
});

describe('sacar un saldo a favor como dinero', () => {
  it('pide el permiso solo cuando pasa de lo que no lleva marca', () => {
    expect(tocaElSaldoMarcado(5000, 15000, 10000)).toBe(false);
    expect(tocaElSaldoMarcado(5001, 15000, 10000)).toBe(true);
    expect(tocaElSaldoMarcado(1, 5000, 11200)).toBe(true);
    expect(tocaElSaldoMarcado(5000, 5000, 0)).toBe(false);
  });
});
