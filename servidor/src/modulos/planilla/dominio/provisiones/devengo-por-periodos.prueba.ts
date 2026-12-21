import { describe, expect, it } from 'vitest';
import { parteDelPeriodoCerrado } from './devengo-por-periodos.js';

describe('parteDelPeriodoCerrado', () => {
  it('una planilla que termina el día del cierre es toda del período cerrado', () => {
    const periodo = { desde: '2026-06-16', hasta: '2026-06-30' };

    expect(parteDelPeriodoCerrado(12_500, { periodo, cierre: '2026-06-30' })).toBe(12_500);
  });

  it('una planilla que empieza después del cierre no aporta nada', () => {
    const periodo = { desde: '2026-07-01', hasta: '2026-07-15' };

    expect(parteDelPeriodoCerrado(12_500, { periodo, cierre: '2026-06-30' })).toBe(0);
  });

  it('una semana del 27-06 al 03-07 reparte por días calendario: 4 de 7 al período cerrado', () => {
    const periodo = { desde: '2026-06-27', hasta: '2026-07-03' };

    const cerrado = parteDelPeriodoCerrado(7_000, { periodo, cierre: '2026-06-30' });

    expect(cerrado).toBe(4_000);
    expect(7_000 - cerrado).toBe(3_000);
  });

  it('el redondeo nunca pasa del monto y el resto queda en el período nuevo', () => {
    const periodo = { desde: '2026-06-28', hasta: '2026-07-04' };

    expect(parteDelPeriodoCerrado(1_001, { periodo, cierre: '2026-06-30' })).toBe(429);
  });
});
