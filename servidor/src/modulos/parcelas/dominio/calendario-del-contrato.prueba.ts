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
      { numero: 1, periodoHasta: '2026-01-31' },
      { numero: 2, periodoHasta: '2026-02-28' },
    ];
    const faltan = cuotasQueFaltan(previstas, conservadas, '2026-01-01');

    expect(faltan).toEqual([prevista(3, '2026-03-01')]);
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
