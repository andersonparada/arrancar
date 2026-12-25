import { describe, expect, it } from 'vitest';
import { subidaDeT1 } from './subida-de-t1.js';

const enT1 = { porDia: 7, porHora: 1 };

describe('lo que sube T-1 al guardar el día', () => {
  it('en día completo son los ocho jornales con séptimo, bonificación y cargas', () => {
    // Salario 1,194.67 + bonificación 77.78 + prestaciones 364.97 + cuotas 127.47.
    expect(subidaDeT1(enT1, '2027-01-04')).toBe(176_489);
  });

  // La pantalla redondea el total de lo pendiente una sola vez (calculado a mano con 68, 50 y 104 días por persona).
  it.each([
    ['2026-12-21', { salarial: 1_015_467, bonificacion: 66_111 }, 176_488],
    ['2027-01-04', { salarial: 746_667, bonificacion: 48_611 }, 176_488],
    ['2026-12-24', { salarial: 1_553_067, bonificacion: 101_111 }, 11_030],
  ])('con lo que ya estaba pendiente el %s sube lo que sube la pantalla', (dia, pendiente, sube) => {
    expect(subidaDeT1(enT1, dia, pendiente)).toBe(sube);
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
