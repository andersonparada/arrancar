import { describe, expect, it } from 'vitest';
import { fechaDeLaActualizacion, finDelMes, sumaDe } from './costos.js';

const diferencia = (fecha: string, montoCentavos: number) => ({ fecha, montoCentavos });

describe('poner al día un lote', () => {
  it('suma con signo lo pendiente', () => {
    expect(sumaDe([diferencia('2026-03-01', 3_750), diferencia('2026-03-02', -500)])).toBe(3_250);
    expect(sumaDe([])).toBe(0);
  });

  it('se fecha con el último cambio, nunca antes de que el producto entrara', () => {
    expect(fechaDeLaActualizacion('2026-03-10', [diferencia('2026-03-02', 1)])).toBe('2026-03-10');
    expect(fechaDeLaActualizacion('2026-03-10', [diferencia('2026-04-02', 1), diferencia('2026-03-20', 1)])).toBe(
      '2026-04-02',
    );
  });

  it('halla el último día del mes, también en febrero bisiesto', () => {
    expect([finDelMes('2026-12-01'), finDelMes('2028-02-01')]).toEqual(['2026-12-31', '2028-02-29']);
  });
});
