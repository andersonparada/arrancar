import { describe, expect, it } from 'vitest';
import { mesesDelSaldo } from './meses-del-saldo';

describe('dónde se escribe el saldo que falta', () => {
  it('lleva al mes que se ve y al anterior, también al cambiar de año', () => {
    expect(mesesDelSaldo('2027-01')).toEqual([
      { periodo: '2027-01', texto: 'Abrir enero de 2027 para escribirlo' },
      { periodo: '2026-12', texto: 'Abrir diciembre de 2026 para declararlo' },
    ]);
  });
});
