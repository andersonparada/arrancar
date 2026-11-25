import { describe, expect, it } from 'vitest';
import type { CuotaPrevista } from './calendario-de-renta.js';
import { cuotasQueFaltan, horizonteDesde, terminaEnSuFecha } from './calendario-del-contrato.js';

const prevista = (numero: number, periodoDesde: string, vencimiento = periodoDesde): CuotaPrevista => ({
  numero,
  vencimiento,
  periodoDesde,
  periodoHasta: periodoDesde,
});

describe('cuotasQueFaltan', () => {
  const previstas = [prevista(1, '2026-01-01'), prevista(2, '2026-02-01'), prevista(3, '2026-03-01')];

  it('sin cuotas conservadas, deja las que vencen desde hoy y las numera desde 1', () => {
    const faltan = cuotasQueFaltan(previstas, [], '2026-02-01');

    expect(faltan.map(({ numero, periodoDesde }) => [numero, periodoDesde])).toEqual([
      [1, '2026-02-01'],
      [2, '2026-03-01'],
    ]);
  });

  it('sigue la numeración de las conservadas y no repite lo que ya cubren', () => {
    const conservadas = [
      { numero: 1, periodoDesde: '2026-01-01', periodoHasta: '2026-01-31' },
      { numero: 2, periodoDesde: '2026-02-01', periodoHasta: '2026-02-28' },
    ];
    const faltan = cuotasQueFaltan(previstas, conservadas, '2026-01-01');

    expect(faltan).toEqual([prevista(3, '2026-03-01')]);
  });

  it('con una conservada en el futuro vuelve a crear los pendientes anteriores a ella', () => {
    const mensuales = Array.from({ length: 12 }, (_, i) => {
      const mes = String(i + 1).padStart(2, '0');
      return {
        numero: i + 1,
        vencimiento: `2026-${mes}-05`,
        periodoDesde: `2026-${mes}-01`,
        periodoHasta: `2026-${mes}-28`,
      };
    });
    const conservadas = [{ numero: 6, periodoDesde: '2026-06-01', periodoHasta: '2026-06-28' }];
    const faltan = cuotasQueFaltan(mensuales, conservadas, '2026-03-01');

    expect(faltan.map(({ periodoDesde }) => periodoDesde.slice(0, 7))).toEqual([
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(faltan[0]?.numero).toBe(7);
  });

  it('conserva la prevista del período en curso aunque su vencimiento nuevo ya pasó', () => {
    const noviembre = { numero: 11, vencimiento: '2026-11-05', periodoDesde: '2026-11-01', periodoHasta: '2026-11-30' };
    const octubre = { numero: 10, vencimiento: '2026-10-05', periodoDesde: '2026-10-01', periodoHasta: '2026-10-31' };

    expect(cuotasQueFaltan([octubre, noviembre], [], '2026-11-24').map((c) => c.periodoDesde)).toEqual(['2026-11-01']);
  });

  it('no deja nada si todo lo previsto ya venció', () => {
    expect(cuotasQueFaltan(previstas, [], '2026-04-01')).toEqual([]);
  });
});

describe('el horizonte', () => {
  it('llega 24 meses después de hoy, o del inicio si el contrato empieza después', () => {
    expect(horizonteDesde('2026-11-24', '2026-01-01')).toBe('2028-11-24');
    expect(horizonteDesde('2026-11-24', '2027-03-01')).toBe('2029-03-01');
  });

  it('un contrato con fecha de fin y sin prórroga termina en su fecha', () => {
    expect(terminaEnSuFecha({ fechaDeFin: '2026-12-31', prorrogaAutomatica: false })).toBe(true);
    expect(terminaEnSuFecha({ fechaDeFin: '2026-12-31', prorrogaAutomatica: true })).toBe(false);
    expect(terminaEnSuFecha({ fechaDeFin: null, prorrogaAutomatica: false })).toBe(false);
  });
});
