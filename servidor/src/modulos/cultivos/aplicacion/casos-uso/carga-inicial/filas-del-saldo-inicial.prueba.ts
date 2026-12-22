import { describe, expect, it } from 'vitest';
import { soloSaldoInicialQuitado } from './filas-del-saldo-inicial.js';

const fila = (cambios: Record<string, unknown>) =>
  ({ origen: 'saldo_inicial', origenId: 'o1', rubroId: 'r1', monto: '100.00', esReversa: false, ...cambios }) as never;

describe('soloSaldoInicialQuitado', () => {
  it('sin filas o con cada fila de saldo inicial contrariada es verdadero', () => {
    expect(soloSaldoInicialQuitado([])).toBe(true);
    expect(soloSaldoInicialQuitado([fila({}), fila({ monto: '-100.00', esReversa: true })])).toBe(true);
  });

  it('un saldo vigente (sin contraria) es falso', () => {
    expect(soloSaldoInicialQuitado([fila({})])).toBe(false);
  });

  it('un movimiento real es falso aunque esté anulado y la suma dé cero', () => {
    const real = [fila({ origen: 'consumo' }), fila({ origen: 'consumo', monto: '-100.00', esReversa: true })];
    expect(soloSaldoInicialQuitado(real)).toBe(false);
  });

  it('dos saldos cuyo neto total da cero pero que no se contrarían entre sí es falso', () => {
    const cruzadas = [fila({}), fila({ origenId: 'o2', monto: '-100.00', esReversa: true })];
    expect(soloSaldoInicialQuitado(cruzadas)).toBe(false);
  });
});
