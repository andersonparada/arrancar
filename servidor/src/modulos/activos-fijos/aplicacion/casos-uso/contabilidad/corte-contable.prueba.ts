import { describe, expect, it } from 'vitest';
import { corteContable } from './corte-contable.js';

describe('corte contable', () => {
  it.each([
    ['2026-02-28', '2026-02-01'],
    ['2028-02-29', '2028-02-01'],
    ['2028-02-28', '2028-01-01'],
    ['2026-03-15', '2026-02-01'],
    ['2026-12-31', '2026-12-01'],
    ['2027-01-01', '2026-12-01'],
  ])('al %s cuentan las cuotas hasta %s', (fecha, cuotasHasta) => {
    expect(corteContable(fecha)).toEqual({ periodo: `${fecha.slice(0, 7)}-01`, ultimoDia: fecha, cuotasHasta });
  });
});
