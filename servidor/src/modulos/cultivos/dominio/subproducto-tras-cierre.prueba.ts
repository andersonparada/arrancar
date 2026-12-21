import { describe, expect, it } from 'vitest';
import { CosechaAnteriorAlCierre, SubproductoFueraDeVentana } from './errores-de-cosechas.js';
import { diasEntre, exigirDentroDeLaVentana } from './subproducto-tras-cierre.js';

describe('diasEntre', () => {
  it('cuenta los días corridos, también entre años', () => {
    expect(diasEntre('2026-12-30', '2027-01-02')).toBe(3);
    expect(diasEntre('2026-03-01', '2026-03-01')).toBe(0);
  });
});

describe('exigirDentroDeLaVentana', () => {
  const base = { fechaDeCierre: '2026-06-01', fecha: '2026-06-10', hoy: '2026-06-10', dias: 90 };

  it('acepta la fecha del cierre y el último día de la ventana', () => {
    expect(() => exigirDentroDeLaVentana({ ...base, fecha: '2026-06-01' })).not.toThrow();
    expect(() => exigirDentroDeLaVentana({ ...base, hoy: '2026-08-30', fecha: '2026-08-30' })).not.toThrow();
  });

  it('rechaza una fecha anterior al cierre', () => {
    expect(() => exigirDentroDeLaVentana({ ...base, fecha: '2026-05-31' })).toThrow(CosechaAnteriorAlCierre);
  });

  it('rechaza el día siguiente al último de la ventana', () => {
    expect(() => exigirDentroDeLaVentana({ ...base, hoy: '2026-08-31' })).toThrow(SubproductoFueraDeVentana);
  });
});
