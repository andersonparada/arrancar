import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { alcanceDeLosTotales, filasDeTotales, SIN_TOTALES } from './totales-de-saldos';

beforeEach(() => setActivePinia(createPinia()));

describe('totales de los saldos iniciales', () => {
  it('una fila por tipo de provisión, sin el ISR', () => {
    const filas = filasDeTotales({ ...SIN_TOTALES, saldos: 2, aguinaldo: '150.25', vacaciones: '1000.00' });

    expect(filas.map(({ clave }) => clave)).toEqual(['aguinaldo', 'bono14', 'vacaciones', 'indemnizacion']);
    expect(filas[0]!.total).toContain('150.25');
    expect(filas[1]!.total).toContain('0.00');
  });

  it('dice si el total es de toda la empresa o parcial', () => {
    expect(alcanceDeLosTotales({ ...SIN_TOTALES, saldos: 3 })).toBe('Total de toda la empresa, 3 saldos.');
    expect(alcanceDeLosTotales({ ...SIN_TOTALES, saldos: 1 })).toBe('Total de toda la empresa, 1 saldo.');
    expect(alcanceDeLosTotales({ ...SIN_TOTALES, saldos: 1, parcial: true })).toContain('parcial');
  });
});
