import { describe, expect, it } from 'vitest';
import { avisosDelPeriodo, periodoEnCurso, periodoPropuesto } from './periodo-de-prestacion';

const codigos = (prestacion: 'aguinaldo' | 'bono_14', fecha: string, periodo: string) =>
  avisosDelPeriodo({ prestacion, fecha, periodo }).map(({ codigo }) => codigo);

describe('el período que se propone para una novedad de aguinaldo', () => {
  it('en diciembre propone el período que cerró el 30 de noviembre (el que empezó el 1 de diciembre del año anterior)', () => {
    expect(periodoPropuesto('aguinaldo', '2026-12-15')).toBe('2025-12-01');
  });

  it('en enero propone el período cerrado dos diciembres atrás: es el segundo 50 %', () => {
    expect(periodoPropuesto('aguinaldo', '2027-01-10')).toBe('2025-12-01');
  });

  it('de febrero a noviembre propone el período que corre: un anticipo', () => {
    expect(periodoPropuesto('aguinaldo', '2026-02-01')).toBe('2025-12-01');
    expect(periodoPropuesto('aguinaldo', '2026-11-30')).toBe('2025-12-01');
  });
});

describe('el período que se propone para una novedad de Bono 14', () => {
  it('en julio propone el período que cerró el 30 de junio', () => {
    expect(periodoPropuesto('bono_14', '2026-07-10')).toBe('2025-07-01');
  });

  it('de agosto a diciembre propone el que corre desde el 1 de julio de ese año', () => {
    expect(periodoPropuesto('bono_14', '2026-08-01')).toBe('2026-07-01');
    expect(periodoPropuesto('bono_14', '2026-12-31')).toBe('2026-07-01');
  });

  it('de enero a junio propone el que empezó el 1 de julio del año anterior', () => {
    expect(periodoPropuesto('bono_14', '2026-01-05')).toBe('2025-07-01');
    expect(periodoPropuesto('bono_14', '2026-06-30')).toBe('2025-07-01');
  });
});

describe('el período en curso (la regla del finiquito, que no es la de la propuesta)', () => {
  it('en diciembre ya corre el período nuevo, que empezó ese 1 de diciembre', () => {
    expect(periodoEnCurso('aguinaldo', '2026-12-15')).toBe('2026-12-01');
    expect(periodoEnCurso('bono_14', '2026-07-01')).toBe('2026-07-01');
  });
});

describe('los avisos del período elegido', () => {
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
