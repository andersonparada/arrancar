import { describe, expect, it } from 'vitest';
import { mesesDelSaldo } from './meses-del-saldo';

const anterior = { periodo: '2026-12', texto: 'Abrir diciembre de 2026' };

describe('dónde se escribe el saldo que falta', () => {
  it('con el mes terminado lleva a él y al anterior, también al cambiar de año', () => {
    expect(mesesDelSaldo('2027-01', new Date(2027, 1, 1))).toEqual([
      { periodo: '2027-01', texto: 'Abrir enero de 2027 para escribirlo' },
      anterior,
    ]);
  });

  it('con el mes sin terminar no ofrece escribirlo', () => {
    expect(mesesDelSaldo('2027-01', new Date(2027, 0, 31))).toEqual([anterior]);
  });
});
