import { describe, expect, it } from 'vitest';
import { subidaDeT1 } from './subida-de-t1.js';

const enT1 = { porDia: 7, porHora: 1 };

describe('lo que sube T-1 al guardar el día', () => {
  it('en día completo son los ocho jornales con séptimo, bonificación y cargas', () => {
    // Salario 1,194.67 + bonificación 77.78 + prestaciones 364.97 + cuotas 127.47.
    expect(subidaDeT1(enT1, '2027-01-04')).toBe(176_489);
  });

  it('en medio asueto solo entra quien trabajó las horas de la mañana', () => {
    expect(subidaDeT1(enT1, '2026-12-24')).toBe(11_031);
  });

  it.each(['2026-12-25', '2026-12-27', '2026-12-08'])('el %s no sube nada', (dia) => {
    expect(subidaDeT1(enT1, dia)).toBe(0);
  });

  it('sin nadie en T-1 no sube nada', () => {
    expect(subidaDeT1({ porDia: 0, porHora: 0 }, '2027-01-04')).toBe(0);
  });
});
