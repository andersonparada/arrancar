import { describe, expect, it } from 'vitest';
import { mensajeDeSaldosFueraDeLaApertura } from './saldos-de-bodega-en-la-apertura.js';

describe('los saldos de bodega que quedaron fuera de la apertura', () => {
  it('pide a soporte que active el módulo y reabrir la carga inicial, con uno', () => {
    expect(mensajeDeSaldosFueraDeLaApertura(1)).toBe(
      'Hay 1 saldo inicial de bodega que no entró en la apertura, porque Inventarios estaba apagado al armarla. Si ' +
        'sigue apagado, pida a soporte que lo active. Después reabra la carga inicial y ciérrela otra vez para que ' +
        'entre. Si no puede reabrirla, pida la partida a su contador. Haga solo una de las dos cosas, para no contarlo ' +
        'dos veces.',
    );
  });

  it('y con varios', () => {
    expect(mensajeDeSaldosFueraDeLaApertura(3)).toBe(
      'Hay 3 saldos iniciales de bodega que no entraron en la apertura, porque Inventarios estaba apagado al armarla. ' +
        'Si sigue apagado, pida a soporte que lo active. Después reabra la carga inicial y ciérrela otra vez para que ' +
        'entren. Si no puede reabrirla, pida la partida a su contador. Haga solo una de las dos cosas, para no ' +
        'contarlos dos veces.',
    );
  });
});
