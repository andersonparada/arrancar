import { describe, expect, it } from 'vitest';
import { cuotaDelVale } from './vale-del-periodo.js';

const vale = {
  esDeSuPeriodo: false,
  montoTotalCentavos: 200_000,
  saldoCentavos: 100_000,
  tomadoEnSuPeriodoCentavos: 100_000,
  periodosMinimos: 5,
};

describe('la cuota de un vale del período', () => {
  it('en su período cobra todo el saldo', () => {
    expect(cuotaDelVale({ ...vale, esDeSuPeriodo: true, saldoCentavos: 200_000 })).toBe(200_000);
  });

  it('después cobra el excedente en los períodos mínimos del plan', () => {
    expect(cuotaDelVale(vale)).toBe(20_000);
  });

  it('nunca pasa del saldo', () => {
    expect(cuotaDelVale({ ...vale, saldoCentavos: 5_000 })).toBe(5_000);
  });

  it('si la planilla de su período ya estaba aprobada, el excedente es el total', () => {
    expect(cuotaDelVale({ ...vale, tomadoEnSuPeriodoCentavos: 0, saldoCentavos: 200_000 })).toBe(40_000);
  });
});
