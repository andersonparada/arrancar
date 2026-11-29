import { describe, expect, it } from 'vitest';
import { errorDelFiltro, filtroDeLaConsulta, filtrosPorOmision } from './filtros-de-tipos';

describe('filtrosPorOmision', () => {
  it('toma los últimos 30 días hasta hoy', () => {
    expect(filtrosPorOmision('USD', new Date(2026, 10, 29))).toEqual({
      moneda: 'USD',
      desde: '2026-10-30',
      hasta: '2026-11-29',
    });
  });
});

describe('errorDelFiltro', () => {
  const bueno = { moneda: 'USD', desde: '2026-01-01', hasta: '2026-01-31' };
  it('acepta un filtro correcto', () => {
    expect(errorDelFiltro(bueno)).toBeUndefined();
  });
  it('pide la moneda y las fechas', () => {
    expect(errorDelFiltro({ ...bueno, moneda: '' })).toBe('Elige la moneda.');
    expect(errorDelFiltro({ ...bueno, desde: '' })).toContain('fecha inicial');
  });
  it('rechaza un rango al revés', () => {
    expect(errorDelFiltro({ ...bueno, desde: '2026-02-01' })).toContain('no puede ser posterior');
  });
  it('acepta un año completo y rechaza más', () => {
    expect(errorDelFiltro({ ...bueno, desde: '2025-12-31', hasta: '2026-12-31' })).toBeUndefined();
    expect(errorDelFiltro({ ...bueno, desde: '2025-12-30', hasta: '2026-12-31' })).toContain('366 días');
  });
});

describe('filtroDeLaConsulta', () => {
  it('manda moneda y rango', () => {
    expect(filtroDeLaConsulta({ moneda: 'USD', desde: 'a', hasta: 'b' })).toEqual({
      moneda: 'USD',
      desde: 'a',
      hasta: 'b',
    });
  });
});
