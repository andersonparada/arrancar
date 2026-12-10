import { describe, expect, it } from 'vitest';
import { fechaDeCarencia, sumarDias } from './carencia.js';

describe('fechaDeCarencia', () => {
  it('suma los días de carencia a la fecha de la aplicación', () => {
    expect(fechaDeCarencia([{ fecha: '2026-12-30', diasDeCarencia: 15 }])).toBe('2027-01-14');
  });

  it('con varios insumos toma la fecha más lejana', () => {
    const insumos = [
      { fecha: '2026-05-10', diasDeCarencia: 7 },
      { fecha: '2026-05-10', diasDeCarencia: 21 },
      { fecha: '2026-05-10', diasDeCarencia: 3 },
    ];

    expect(fechaDeCarencia(insumos)).toBe('2026-05-31');
  });

  it('una carencia de cero días vence el mismo día de la aplicación', () => {
    expect(fechaDeCarencia([{ fecha: '2026-05-10', diasDeCarencia: 0 }])).toBe('2026-05-10');
  });

  it('los insumos sin dato no cuentan, y sin ningún dato no hay carencia', () => {
    expect(fechaDeCarencia([{ fecha: '2026-05-10', diasDeCarencia: null }])).toBeNull();
    expect(fechaDeCarencia([])).toBeNull();
    expect(
      fechaDeCarencia([
        { fecha: '2026-05-10', diasDeCarencia: null },
        { fecha: '2026-05-10', diasDeCarencia: 2 },
      ]),
    ).toBe('2026-05-12');
  });

  it('cruza el fin de año y los años bisiestos', () => {
    expect(sumarDias('2027-12-31', 1)).toBe('2028-01-01');
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
  });
});
