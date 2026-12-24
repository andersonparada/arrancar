import { describe, expect, it } from 'vitest';
import { condicionVigente } from './condicion.js';
import { quetzales } from './formato.js';

const condicion = (salarioBase: string, vigenteDesde: string, vigenteHasta: string | null) => ({
  salarioBase,
  vigenteDesde,
  vigenteHasta,
});

describe('la condición que rige en la hoja', () => {
  const condiciones = [condicion('140.00', '2027-03-01', null), condicion('128.00', '2026-11-02', '2027-02-28')];

  it('es la del día, no la última de la lista ni la más nueva', () => {
    expect(condicionVigente(condiciones, '2027-01-04')?.salarioBase).toBe('128.00');
    expect(condicionVigente(condiciones, '2027-03-01')?.salarioBase).toBe('140.00');
  });

  it('sin ninguna vigente no hay cifra, y lo que falta no se escribe como cero', () => {
    expect(condicionVigente(condiciones, '2026-01-01')).toBeNull();
    expect(quetzales(null)).toBe('sin dato');
  });
});
