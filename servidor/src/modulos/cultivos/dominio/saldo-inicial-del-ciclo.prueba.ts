import { describe, expect, it } from 'vitest';
import { SaldoInicialInvalido } from './errores-de-saldo-inicial.js';
import { diaAnterior, exigirCorteAnteriorAlInicio, renglonesValidosDeSaldoInicial } from './saldo-inicial-del-ciclo.js';

describe('exigirCorteAnteriorAlInicio', () => {
  it('acepta un corte anterior a la fecha de inicio', () => {
    expect(() =>
      exigirCorteAnteriorAlInicio({ fechaDeCorte: '2026-12-31', fechaDeInicio: '2027-01-01' }),
    ).not.toThrow();
  });

  it('rechaza un corte igual o posterior al inicio', () => {
    for (const fechaDeCorte of ['2027-01-01', '2027-02-01'])
      expect(() => exigirCorteAnteriorAlInicio({ fechaDeCorte, fechaDeInicio: '2027-01-01' })).toThrow(
        SaldoInicialInvalido,
      );
  });

  it('rechaza una fecha que no existe', () => {
    expect(() => exigirCorteAnteriorAlInicio({ fechaDeCorte: '2026-02-30', fechaDeInicio: '2027-01-01' })).toThrow(
      SaldoInicialInvalido,
    );
  });
});

describe('renglonesValidosDeSaldoInicial', () => {
  it('pasa los montos a centavos enteros sin flotantes', () => {
    const renglones = renglonesValidosDeSaldoInicial([
      { rubroId: 'a', monto: '0.10' },
      { rubroId: 'b', monto: '1250.5' },
    ]);
    expect(renglones).toEqual([
      { rubroId: 'a', montoCentavos: 10 },
      { rubroId: 'b', montoCentavos: 125_050 },
    ]);
  });

  it('exige al menos un renglón', () => {
    expect(() => renglonesValidosDeSaldoInicial([])).toThrow(SaldoInicialInvalido);
  });

  it('rechaza un rubro repetido', () => {
    expect(() =>
      renglonesValidosDeSaldoInicial([
        { rubroId: 'a', monto: '1.00' },
        { rubroId: 'a', monto: '2.00' },
      ]),
    ).toThrow('repetirse');
  });

  it('rechaza cero, negativos y más de dos decimales', () => {
    for (const monto of ['0', '0.00', '-5.00', '1.234', 'abc'])
      expect(() => renglonesValidosDeSaldoInicial([{ rubroId: 'a', monto }])).toThrow(SaldoInicialInvalido);
  });
});

describe('diaAnterior', () => {
  it('cruza meses, años y febrero bisiesto', () => {
    expect(diaAnterior('2027-01-01')).toBe('2026-12-31');
    expect(diaAnterior('2028-03-01')).toBe('2028-02-29');
    expect(diaAnterior('2027-03-15')).toBe('2027-03-14');
  });
});
