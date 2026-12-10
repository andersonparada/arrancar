import { describe, expect, it } from 'vitest';
import { diasALaMeta, esPlanDeLevante, metaVencida, textoDeDiasALaMeta } from './plan-de-levante';

describe('plan de levante', () => {
  it('un lote es un plan si tiene al menos una meta', () => {
    expect(esPlanDeLevante({ pesoMetaKg: null, gdpMetaKg: null, fechaObjetivo: null })).toBe(false);
    expect(esPlanDeLevante({ pesoMetaKg: '350.00', gdpMetaKg: null, fechaObjetivo: null })).toBe(true);
    expect(esPlanDeLevante({ pesoMetaKg: null, gdpMetaKg: '0.800', fechaObjetivo: null })).toBe(true);
    expect(esPlanDeLevante({ pesoMetaKg: null, gdpMetaKg: null, fechaObjetivo: '2027-03-01' })).toBe(true);
  });

  it('cuenta los días de hoy a la fecha objetivo, también al cruzar un fin de mes o de año', () => {
    expect(diasALaMeta('2026-12-31', '2026-12-09')).toBe(22);
    expect(diasALaMeta('2027-01-02', '2026-12-31')).toBe(2);
    expect(diasALaMeta('2026-12-09', '2026-12-09')).toBe(0);
    expect(diasALaMeta('2026-12-01', '2026-12-09')).toBe(-8);
    expect(diasALaMeta(null, '2026-12-09')).toBeNull();
  });

  it('dice lo que falta en palabras, en singular y en plural', () => {
    expect(textoDeDiasALaMeta(null)).toBe('Sin fecha objetivo');
    expect(textoDeDiasALaMeta(0)).toBe('La meta es hoy');
    expect(textoDeDiasALaMeta(1)).toBe('Falta 1 día');
    expect(textoDeDiasALaMeta(12)).toBe('Faltan 12 días');
    expect(textoDeDiasALaMeta(-1)).toBe('Pasó hace 1 día');
    expect(textoDeDiasALaMeta(-3)).toBe('Pasó hace 3 días');
  });

  it('solo un lote abierto con la fecha ya pasada tiene la meta vencida', () => {
    const hoy = '2026-12-09';
    expect(metaVencida({ estado: 'abierto', fechaObjetivo: '2026-12-01' }, hoy)).toBe(true);
    expect(metaVencida({ estado: 'abierto', fechaObjetivo: '2026-12-09' }, hoy)).toBe(false);
    expect(metaVencida({ estado: 'cerrado', fechaObjetivo: '2026-12-01' }, hoy)).toBe(false);
    expect(metaVencida({ estado: 'abierto', fechaObjetivo: null }, hoy)).toBe(false);
  });
});
