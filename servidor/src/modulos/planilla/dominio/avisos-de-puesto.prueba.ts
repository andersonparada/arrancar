import { describe, expect, it } from 'vitest';
import {
  avisoDePeriodoDePago,
  avisoDeSalarioBajoElMinimo,
  bajoElMinimo,
  minimoEnCentavos,
  type PagoDelPuesto,
} from './avisos-de-puesto.js';
import { conceptosDeSistemaDelPuesto } from './conceptos-de-sistema-del-puesto.js';

/** Agrícola, circunscripción 2 de la semilla de las pruebas del lector de cifras. */
const minimo = minimoEnCentavos('119.21', '3625.89');

const pago = (
  salarioBase: string,
  unidadDelSalario: PagoDelPuesto['unidadDelSalario'],
  cambios: Partial<PagoDelPuesto> = {},
) => ({ salarioBase, unidadDelSalario, jornada: 'diurna', horasSemanales: null, ...cambios }) satisfies PagoDelPuesto;

describe('salario bajo el mínimo', () => {
  it.each([
    ['mes', '3625.89', false],
    ['mes', '3625.88', true],
    ['quincena', '1812.95', false],
    ['quincena', '1812.94', true],
    ['semana', '834.47', false],
    ['semana', '834.46', true],
    ['dia', '119.21', false],
    ['dia', '119.20', true],
  ] as const)('%s de %s: bajo el mínimo = %s', (unidad, salario, esperado) => {
    expect(bajoElMinimo(pago(salario, unidad), minimo)).toBe(esperado);
  });

  it('por hora, el mínimo es el diario entre las horas de la jornada', () => {
    expect(bajoElMinimo(pago('14.90', 'hora'), minimo)).toBe(true);
    expect(bajoElMinimo(pago('14.91', 'hora'), minimo)).toBe(false);
    expect(bajoElMinimo(pago('17.03', 'hora', { jornada: 'mixta' }), minimo)).toBe(false);
    expect(bajoElMinimo(pago('17.02', 'hora', { jornada: 'mixta' }), minimo)).toBe(true);
  });

  it('la jornada parcial se compara en proporción a sus horas semanales', () => {
    const media = { jornada: 'parcial', horasSemanales: '22.0' } as const;

    expect(bajoElMinimo(pago('59.60', 'dia', media), minimo)).toBe(true);
    expect(bajoElMinimo(pago('59.61', 'dia', media), minimo)).toBe(false);
  });

  it('un puesto sin salario no se compara', () => {
    expect(
      bajoElMinimo({ salarioBase: null, unidadDelSalario: null, jornada: 'diurna', horasSemanales: null }, minimo),
    ).toBe(false);
  });

  it('el aviso dice la circunscripción y no trae cifras', () => {
    const aviso = avisoDeSalarioBajoElMinimo([1, 2]);

    expect(aviso?.codigo).toBe('puesto_bajo_minimo');
    expect(aviso?.mensaje).toContain('1 y 2');
    expect(aviso?.mensaje).not.toMatch(/\d{3,}/);
    expect(avisoDeSalarioBajoElMinimo([])).toBeNull();
  });
});

describe('plazo de pago (CT art. 92)', () => {
  it('el trabajo manual pagado cada mes tiene aviso', () => {
    expect(avisoDePeriodoDePago({ claseDeTrabajo: 'manual', periodicidad: 'mensual' })?.codigo).toBe(
      'periodo_de_pago_mayor_al_legal',
    );
  });

  it.each([
    ['manual', 'quincenal'],
    ['manual', 'semanal'],
    ['intelectual', 'mensual'],
    ['domestico', 'mensual'],
  ] as const)('%s pagado %s no tiene aviso', (claseDeTrabajo, periodicidad) => {
    expect(avisoDePeriodoDePago({ claseDeTrabajo, periodicidad })).toBeNull();
  });
});

describe('conceptos de sistema que muestra el puesto (D22-1 y D22-4)', () => {
  const claves = (
    tipoDePago: 'sueldo' | 'jornal' | 'destajo' | 'mixto',
    unidadDelSalario: PagoDelPuesto['unidadDelSalario'],
  ) => conceptosDeSistemaDelPuesto({ tipoDePago, unidadDelSalario }).map(({ claveDeSistema }) => claveDeSistema);

  it('el sueldo mensual o quincenal solo lleva bonificación: el salario ya incluye descansos y asuetos', () => {
    expect(claves('sueldo', 'mes')).toEqual(['bonificacion_incentivo']);
    expect(claves('sueldo', 'quincena')).toEqual(['bonificacion_incentivo']);
  });

  it('el sueldo semanal lleva bonificación y asueto, sin séptimo', () => {
    expect(claves('sueldo', 'semana')).toEqual(['bonificacion_incentivo', 'asueto_pagado']);
  });

  it('el jornal, el destajo y el mixto llevan bonificación, séptimo y asueto', () => {
    const todos = ['bonificacion_incentivo', 'septimo_dia', 'asueto_pagado'];

    expect(claves('jornal', 'dia')).toEqual(todos);
    expect(claves('destajo', null)).toEqual(todos);
    expect(claves('mixto', 'dia')).toEqual(todos);
  });

  it('un sueldo sin unidad solo lleva la bonificación: no se adivina', () => {
    expect(claves('sueldo', null)).toEqual(['bonificacion_incentivo']);
  });

  it('trae el nombre del concepto de ley', () => {
    expect(conceptosDeSistemaDelPuesto({ tipoDePago: 'jornal', unidadDelSalario: 'dia' })[1]).toEqual({
      claveDeSistema: 'septimo_dia',
      nombre: 'Séptimo día',
    });
  });
});
