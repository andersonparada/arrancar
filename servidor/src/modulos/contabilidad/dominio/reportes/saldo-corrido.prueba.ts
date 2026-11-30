import { describe, expect, it } from 'vitest';
import { columnasDeSaldo, conSaldoCorrido } from './saldo-corrido.js';

describe('conSaldoCorrido', () => {
  it('suma el Debe y resta el Haber sobre el saldo anterior', () => {
    const resultado = conSaldoCorrido(10000, [
      { debeCentavos: 5000, haberCentavos: 0 },
      { debeCentavos: 0, haberCentavos: 22000 },
    ]);

    expect(resultado.movimientos.map(({ saldoCentavos }) => saldoCentavos)).toEqual([15000, -7000]);
    expect(resultado.saldoFinalCentavos).toBe(-7000);
  });

  it('sin movimientos el saldo final es el anterior', () => {
    expect(conSaldoCorrido(300, []).saldoFinalCentavos).toBe(300);
  });
});

describe('columnasDeSaldo', () => {
  it('reparte el signo entre deudor y acreedor', () => {
    expect(columnasDeSaldo(250)).toEqual({ deudorCentavos: 250, acreedorCentavos: 0 });
    expect(columnasDeSaldo(-250)).toEqual({ deudorCentavos: 0, acreedorCentavos: 250 });
    expect(columnasDeSaldo(0)).toEqual({ deudorCentavos: 0, acreedorCentavos: 0 });
  });
});
