import { describe, expect, it } from 'vitest';
import { diciembreDe, ultimoDiaDelMes } from './corte.js';

describe('corte de un reporte', () => {
  it('el último día del mes respeta los meses cortos y los bisiestos', () => {
    expect(ultimoDiaDelMes('2026-09-01')).toBe('2026-09-30');
    expect(ultimoDiaDelMes('2026-12-01')).toBe('2026-12-31');
    expect(ultimoDiaDelMes('2027-02-01')).toBe('2027-02-28');
    expect(ultimoDiaDelMes('2028-02-01')).toBe('2028-02-29');
  });

  it('diciembre de un año es su período', () => {
    expect(diciembreDe(2026)).toBe('2026-12-01');
  });
});
