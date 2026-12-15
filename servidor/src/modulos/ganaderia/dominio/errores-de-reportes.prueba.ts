import { describe, expect, it } from 'vitest';
import { exigirPeriodo, ReporteInvalido } from './errores-de-reportes.js';

describe('exigirPeriodo', () => {
  it('acepta un período de hasta un año', () => {
    expect(() => exigirPeriodo('2026-01-01', '2026-12-31')).not.toThrow();
    expect(() => exigirPeriodo('2026-03-01', '2026-03-01')).not.toThrow();
  });

  it('rechaza fechas al revés y períodos de más de un año', () => {
    expect(() => exigirPeriodo('2026-06-01', '2026-05-01')).toThrow(ReporteInvalido);
    expect(() => exigirPeriodo('2025-01-01', '2026-06-01')).toThrow(ReporteInvalido);
  });
});
