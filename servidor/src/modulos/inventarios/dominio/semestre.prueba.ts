import { describe, expect, it } from 'vitest';
import { corteDelSemestre, mesCompletoQueTerminaEn, SemestreInvalido } from './semestre.js';

describe('semestre del reporte de la SAT', () => {
  it('el primero corta el 30 de junio y el segundo el 31 de diciembre', () => {
    expect(corteDelSemestre(2026, 1)).toEqual({ periodo: '2026-06-01', fin: '2026-06-30', inicio: '2026-01-01' });
    expect(corteDelSemestre(2026, 2)).toEqual({ periodo: '2026-12-01', fin: '2026-12-31', inicio: '2026-07-01' });
  });

  it('rechaza un semestre o un año que no existen', () => {
    expect(() => corteDelSemestre(2026, 3)).toThrow(SemestreInvalido);
    expect(() => corteDelSemestre(26, 1)).toThrow(SemestreInvalido);
  });

  it('reconoce el último día de un mes', () => {
    expect(mesCompletoQueTerminaEn('2028-02-29')).toBe('2028-02-01');
    expect(mesCompletoQueTerminaEn('2027-02-28')).toBe('2027-02-01');
    expect(mesCompletoQueTerminaEn('2027-02-27')).toBeNull();
  });
});
