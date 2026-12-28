import { describe, expect, it } from 'vitest';
import { avisosDelPeriodo, esPrestacionAnual, periodoPropuestoDeLaPrestacion } from './periodo-de-prestacion.js';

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

const codigos = (prestacion: 'aguinaldo' | 'bono_14', fecha: string, periodo: string) =>
  avisosDelPeriodo({ prestacion, fecha, periodo }).map(({ codigo }) => codigo);

describe('avisosDelPeriodo', () => {
  it('el pago de diciembre del período cerrado no avisa nada', () => {
    expect(codigos('aguinaldo', '2026-12-15', '2025-12-01')).toEqual([]);
    expect(codigos('aguinaldo', '2027-01-10', '2025-12-01')).toEqual([]);
    expect(codigos('bono_14', '2026-07-10', '2025-07-01')).toEqual([]);
  });

  it('un pago del período que corre es un anticipo', () => {
    expect(codigos('aguinaldo', '2026-05-10', '2025-12-01')).toEqual(['anticipo_de_prestacion']);
    expect(codigos('bono_14', '2026-09-10', '2026-07-01')).toEqual(['anticipo_de_prestacion']);
  });

  it('un pago después del plazo de la ley es tardío', () => {
    expect(codigos('aguinaldo', '2026-03-10', '2024-12-01')).toContain('pago_tardio_de_prestacion');
    expect(codigos('bono_14', '2026-08-20', '2025-07-01')).toEqual(['pago_tardio_de_prestacion']);
  });

  it('un período más viejo que el inmediato anterior avisa que es antiguo', () => {
    expect(codigos('aguinaldo', '2026-12-15', '2024-12-01')).toContain('periodo_de_prestacion_antiguo');
    expect(codigos('bono_14', '2026-07-10', '2024-07-01')).toContain('periodo_de_prestacion_antiguo');
  });
});

describe('la planilla que termina antes del cierre del período (PL-20b)', () => {
  const anticipo = (finDeLaPlanilla: string | undefined) =>
    avisosDelPeriodo({
      prestacion: 'bono_14',
      fecha: '2027-06-27',
      periodo: '2026-07-01',
      ...(finDeLaPlanilla !== undefined && { finDeLaPlanilla }),
    })[0]?.texto;

  it('la del 27 de junio dice que el pago irá al gasto y en cuál pagarlo', () => {
    expect(anticipo('2027-06-27')).toContain('el pago irá al gasto y no a la provisión');
    expect(anticipo('2027-06-27')).toContain('30 de junio o después');
  });

  it('la que termina el 30 de junio o no lleva provisión solo dice que es un anticipo', () => {
    expect(anticipo('2027-06-30')).not.toContain('gasto');
    expect(anticipo(undefined)).not.toContain('gasto');
  });
});
