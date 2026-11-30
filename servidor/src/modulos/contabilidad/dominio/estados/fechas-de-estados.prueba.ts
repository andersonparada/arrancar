import { describe, expect, it } from 'vitest';
import {
  diaAnterior,
  ejercicioDe,
  mismaFechaDelAnioAnterior,
  primerDiaDelEjercicio,
  ultimoDiaDelEjercicio,
} from './fechas-de-estados.js';

describe('fechas de los estados', () => {
  it('el día anterior cruza meses y años', () => {
    expect(diaAnterior('2026-03-01')).toBe('2026-02-28');
    expect(diaAnterior('2024-03-01')).toBe('2024-02-29');
    expect(diaAnterior('2026-01-01')).toBe('2025-12-31');
  });

  it('el comparativo es la misma fecha un año antes', () => {
    expect(mismaFechaDelAnioAnterior('2026-06-15')).toBe('2025-06-15');
    expect(mismaFechaDelAnioAnterior('2026-01-01')).toBe('2025-01-01');
  });

  it('el último día de un mes sigue siendo el último día del mismo mes del año anterior', () => {
    expect(mismaFechaDelAnioAnterior('2025-02-28')).toBe('2024-02-29');
    expect(mismaFechaDelAnioAnterior('2024-02-29')).toBe('2023-02-28');
    expect(mismaFechaDelAnioAnterior('2026-04-30')).toBe('2025-04-30');
  });

  it('el ejercicio es el año calendario', () => {
    expect(ejercicioDe('2026-07-04')).toBe(2026);
    expect(primerDiaDelEjercicio(2026)).toBe('2026-01-01');
    expect(ultimoDiaDelEjercicio(2026)).toBe('2026-12-31');
  });
});
