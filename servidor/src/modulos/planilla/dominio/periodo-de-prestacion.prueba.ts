import { describe, expect, it } from 'vitest';
import { esPrestacionAnual, periodoPropuestoDeLaPrestacion } from './periodo-de-prestacion.js';

describe('periodoPropuestoDeLaPrestacion', () => {
  it('el aguinaldo de diciembre paga el período que cerró el 30 de noviembre', () => {
    expect(periodoPropuestoDeLaPrestacion('aguinaldo', '2026-12-15')).toBe('2025-12-01');
  });

  it('el aguinaldo de enero es el segundo 50 % del período ya cerrado', () => {
    expect(periodoPropuestoDeLaPrestacion('aguinaldo', '2027-01-10')).toBe('2025-12-01');
  });

  it('el aguinaldo de febrero a noviembre es un anticipo del período que corre', () => {
    expect(periodoPropuestoDeLaPrestacion('aguinaldo', '2026-03-04')).toBe('2025-12-01');
    expect(periodoPropuestoDeLaPrestacion('aguinaldo', '2026-11-30')).toBe('2025-12-01');
  });

  it('el Bono 14 de julio paga el período que cerró el 30 de junio', () => {
    expect(periodoPropuestoDeLaPrestacion('bono_14', '2026-07-10')).toBe('2025-07-01');
  });

  it('el Bono 14 de agosto a diciembre es el período que corre', () => {
    expect(periodoPropuestoDeLaPrestacion('bono_14', '2026-08-01')).toBe('2026-07-01');
    expect(periodoPropuestoDeLaPrestacion('bono_14', '2026-12-31')).toBe('2026-07-01');
  });

  it('el Bono 14 de enero a junio es un anticipo del período que corre', () => {
    expect(periodoPropuestoDeLaPrestacion('bono_14', '2026-01-05')).toBe('2025-07-01');
    expect(periodoPropuestoDeLaPrestacion('bono_14', '2026-06-30')).toBe('2025-07-01');
  });
});

describe('esPrestacionAnual', () => {
  it('solo reconoce el aguinaldo y el Bono 14', () => {
    expect(esPrestacionAnual('aguinaldo')).toBe(true);
    expect(esPrestacionAnual('bono_14')).toBe(true);
    expect(esPrestacionAnual('bonificacion_voluntaria')).toBe(false);
    expect(esPrestacionAnual(undefined)).toBe(false);
  });
});
