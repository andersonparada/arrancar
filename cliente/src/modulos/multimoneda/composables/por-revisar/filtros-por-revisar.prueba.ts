import { describe, expect, it } from 'vitest';
import { errorDelRango, filtrosPorOmision, rangoDeLaConsulta } from './filtros-por-revisar';

describe('filtrosPorOmision', () => {
  it('toma los últimos 90 días hasta hoy', () => {
    expect(filtrosPorOmision(new Date(2026, 10, 29))).toEqual({ desde: '2026-08-31', hasta: '2026-11-29' });
  });
});

describe('errorDelRango', () => {
  const bueno = { desde: '2026-01-01', hasta: '2026-01-31' };
  it('acepta un rango correcto', () => {
    expect(errorDelRango(bueno)).toBeUndefined();
  });
  it('pide las dos fechas', () => {
    expect(errorDelRango({ ...bueno, desde: '' })).toContain('fecha inicial');
  });
  it('rechaza un rango al revés', () => {
    expect(errorDelRango({ desde: '2026-02-01', hasta: '2026-01-31' })).toContain('no puede ser posterior');
  });
  it('acepta un año y rechaza más', () => {
    expect(errorDelRango({ desde: '2025-12-31', hasta: '2026-12-31' })).toBeUndefined();
    expect(errorDelRango({ desde: '2025-12-30', hasta: '2026-12-31' })).toContain('un año');
  });
});

describe('rangoDeLaConsulta', () => {
  it('manda solo las dos fechas', () => {
    expect(rangoDeLaConsulta({ desde: 'a', hasta: 'b' })).toEqual({ desde: 'a', hasta: 'b' });
  });
});
