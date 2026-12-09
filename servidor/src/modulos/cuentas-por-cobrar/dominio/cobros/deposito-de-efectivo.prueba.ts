import { describe, expect, it } from 'vitest';
import {
  cuadrarElDeposito,
  diasSinDepositar,
  exigirFechaDelDeposito,
  exigirRecibosDepositables,
  tramoDeAntiguedad,
  type ReciboPorDepositar,
} from './deposito-de-efectivo.js';

const recibo = (cambios: Partial<ReciboPorDepositar> = {}): ReciboPorDepositar => ({
  id: crypto.randomUUID(),
  numeroImpreso: 'RC-000001',
  forma: 'directo',
  medio: 'efectivo',
  estado: 'vigente',
  fecha: '2026-12-01',
  montoCentavos: 10000,
  moneda: 'GTQ',
  depositoDeEfectivoId: null,
  ...cambios,
});

describe('recibos que se pueden depositar', () => {
  it('acepta efectivo directo vigente y pendiente', () => {
    const r = recibo();
    expect(() => exigirRecibosDepositables([r.id], [r])).not.toThrow();
  });

  it('rechaza una lista vacía, repetidos y recibos que no se hallaron', () => {
    const r = recibo();
    expect(() => exigirRecibosDepositables([], [])).toThrowError(
      expect.objectContaining({ codigo: 'deposito_sin_recibos' }),
    );
    expect(() => exigirRecibosDepositables([r.id, r.id], [r])).toThrowError(
      expect.objectContaining({ codigo: 'recibo_no_depositable' }),
    );
    expect(() => exigirRecibosDepositables([r.id, 'otro'], [r])).toThrowError(
      expect.objectContaining({ codigo: 'recibo_no_depositable' }),
    );
  });

  it.each([
    ['cheque', { medio: 'cheque' }],
    ['de caja', { forma: 'caja' }],
    ['anulado', { estado: 'anulado' }],
    ['ya depositado', { depositoDeEfectivoId: 'x' }],
    ['de otra moneda', { moneda: 'USD' }],
  ])('rechaza el recibo %s', (_nombre, cambios) => {
    const buenos = recibo();
    const malo = recibo(cambios);
    expect(() => exigirRecibosDepositables([buenos.id, malo.id], [buenos, malo])).toThrowError(
      expect.objectContaining({ codigo: 'recibo_no_depositable' }),
    );
  });
});

describe('cuadre del depósito', () => {
  const recibos = [recibo({ montoCentavos: 10000 }), recibo({ montoCentavos: 2550 })];

  it('suma los recibos y, si cuadra, no lleva motivo', () => {
    expect(cuadrarElDeposito(recibos, { montoDepositadoCentavos: 12550 })).toEqual({
      totalDeRecibosCentavos: 12550,
      diferenciaCentavos: 0,
      motivoDeDiferencia: null,
    });
    expect(() => cuadrarElDeposito(recibos, { montoDepositadoCentavos: 12550, motivoDeDiferencia: 'x' })).toThrowError(
      expect.objectContaining({ codigo: 'motivo_de_diferencia_sobrante' }),
    );
  });

  it('una diferencia exige su motivo y queda con signo', () => {
    expect(() => cuadrarElDeposito(recibos, { montoDepositadoCentavos: 12000 })).toThrowError(
      expect.objectContaining({ codigo: 'diferencia_de_deposito_sin_motivo' }),
    );
    expect(
      cuadrarElDeposito(recibos, { montoDepositadoCentavos: 12000, motivoDeDiferencia: ' Faltó un billete ' }),
    ).toEqual({
      totalDeRecibosCentavos: 12550,
      diferenciaCentavos: -550,
      motivoDeDiferencia: 'Faltó un billete',
    });
  });
});

describe('fecha del depósito', () => {
  const recibos = [recibo({ fecha: '2026-12-01' })];

  it('no es futura ni anterior al recibo más reciente', () => {
    expect(() => exigirFechaDelDeposito('2026-12-02', recibos, '2026-12-02')).not.toThrow();
    expect(() => exigirFechaDelDeposito('2026-12-03', recibos, '2026-12-02')).toThrowError(
      expect.objectContaining({ codigo: 'fecha_de_deposito_invalida' }),
    );
    expect(() => exigirFechaDelDeposito('2026-11-30', recibos, '2026-12-02')).toThrowError(
      expect.objectContaining({ codigo: 'fecha_de_deposito_invalida' }),
    );
  });
});

describe('antigüedad del efectivo sin depositar', () => {
  it('cuenta días enteros y los reparte en tramos', () => {
    expect(diasSinDepositar('2026-12-01', '2026-12-02')).toBe(1);
    expect(diasSinDepositar('2026-12-05', '2026-12-02')).toBe(0);
    expect(tramoDeAntiguedad(2)).toBe('hasta_2_dias');
    expect(tramoDeAntiguedad(3)).toBe('de_3_a_7_dias');
    expect(tramoDeAntiguedad(30)).toBe('de_8_a_30_dias');
    expect(tramoDeAntiguedad(31)).toBe('mas_de_30_dias');
  });
});
