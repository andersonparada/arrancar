import { describe, expect, it } from 'vitest';
import { finDelPeriodo } from './fin-del-periodo';

const grupo = (periodicidad: 'semanal' | 'catorcenal' | 'quincenal' | 'mensual') => ({
  periodicidad,
  fechaAncla: '2026-01-05',
});

describe('el fin del período al cambiar «Del»', () => {
  it('cierra la semana y la catorcena que parten de la fecha ancla', () => {
    expect(finDelPeriodo(grupo('semanal'), '2026-12-21')).toBe('2026-12-27');
    expect(finDelPeriodo(grupo('semanal'), '2026-12-23')).toBe('2026-12-27');
    expect(finDelPeriodo(grupo('semanal'), '2025-12-29')).toBe('2026-01-04');
    expect(finDelPeriodo(grupo('catorcenal'), '2026-01-19')).toBe('2026-02-01');
  });

  it('cierra la quincena y el mes', () => {
    expect(finDelPeriodo(grupo('quincenal'), '2027-02-01')).toBe('2027-02-15');
    expect(finDelPeriodo(grupo('quincenal'), '2027-02-16')).toBe('2027-02-28');
    expect(finDelPeriodo(grupo('mensual'), '2028-02-01')).toBe('2028-02-29');
  });
});
