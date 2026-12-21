import { describe, expect, it } from 'vitest';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import { pisoDeLasVacaciones, salarioNoSuperaElMinimo } from './minimo-del-finiquito.js';

describe('finiquito: gana el mínimo o menos', () => {
  const MINIMO_DIARIO = 10_000;

  it('un jornal se compara con el mínimo diario', () => {
    expect(salarioNoSuperaElMinimo({ unidadDelSalario: 'dia', salarioBase: 10_000 }, MINIMO_DIARIO)).toBe(true);
    expect(salarioNoSuperaElMinimo({ unidadDelSalario: 'dia', salarioBase: 10_001 }, MINIMO_DIARIO)).toBe(false);
  });

  it('un sueldo mensual se compara con el mínimo mensual: el diario por 365/12', () => {
    expect(salarioNoSuperaElMinimo({ unidadDelSalario: 'mes', salarioBase: 304_166 }, MINIMO_DIARIO)).toBe(true);
    expect(salarioNoSuperaElMinimo({ unidadDelSalario: 'mes', salarioBase: 304_167 }, MINIMO_DIARIO)).toBe(false);
  });

  it('sin mínimo, sin salario o con una unidad que no se compara no se adivina', () => {
    expect(salarioNoSuperaElMinimo({ unidadDelSalario: 'dia', salarioBase: 1 }, null)).toBe(false);
    expect(salarioNoSuperaElMinimo({ unidadDelSalario: null, salarioBase: null }, MINIMO_DIARIO)).toBe(false);
    expect(salarioNoSuperaElMinimo({ unidadDelSalario: 'hora', salarioBase: 1 }, MINIMO_DIARIO)).toBe(false);
  });
});

describe('finiquito: piso de las vacaciones compensadas', () => {
  const vacaciones = (cantidad: string | null) =>
    lineaDe(conceptoDe('vacaciones_compensadas'), { monto: 1, origen: 'sistema', cantidad });

  it('es el mínimo diario por los días compensados', () => {
    expect(pisoDeLasVacaciones([vacaciones('7.50')], 10_000)).toBe(75_000);
  });

  it('sin mínimo o sin días es cero', () => {
    expect(pisoDeLasVacaciones([vacaciones('7.50')], null)).toBe(0);
    expect(pisoDeLasVacaciones([vacaciones(null)], 10_000)).toBe(0);
  });
});
