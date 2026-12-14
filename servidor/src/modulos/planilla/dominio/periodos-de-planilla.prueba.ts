import { describe, expect, it } from 'vitest';
import {
  diasDelPeriodo,
  esPeriodoDelGrupo,
  periodoQueContiene,
  periodoSiguiente,
  primerDiaDelMes,
  sumarDias,
  ultimoDiaDelMes,
} from './periodos-de-planilla.js';

/** El 5 de enero de 2026 es lunes: la semana de trabajo empieza el lunes. */
const semanal = { periodicidad: 'semanal', fechaAncla: '2026-01-05' } as const;
const catorcenal = { periodicidad: 'catorcenal', fechaAncla: '2026-01-05' } as const;
const quincenal = { periodicidad: 'quincenal', fechaAncla: '2026-01-05' } as const;
const mensual = { periodicidad: 'mensual', fechaAncla: '2026-01-05' } as const;

describe('periodos de planilla', () => {
  it('semanal: la semana que parte de la fecha ancla', () => {
    expect(periodoQueContiene(semanal, '2026-01-14')).toEqual({ desde: '2026-01-12', hasta: '2026-01-18' });
    expect(periodoQueContiene(semanal, '2026-01-12')).toEqual({ desde: '2026-01-12', hasta: '2026-01-18' });
    expect(periodoQueContiene(semanal, '2026-01-18')).toEqual({ desde: '2026-01-12', hasta: '2026-01-18' });
  });

  it('semanal: una fecha anterior al ancla también cae en su semana', () => {
    expect(periodoQueContiene(semanal, '2025-12-31')).toEqual({ desde: '2025-12-29', hasta: '2026-01-04' });
  });

  it('catorcenal: catorce días desde la fecha ancla', () => {
    expect(periodoQueContiene(catorcenal, '2026-01-20')).toEqual({ desde: '2026-01-19', hasta: '2026-02-01' });
  });

  it('quincenal: del 1 al 15 y del 16 al fin de mes (también en febrero bisiesto)', () => {
    expect(periodoQueContiene(quincenal, '2026-03-10')).toEqual({ desde: '2026-03-01', hasta: '2026-03-15' });
    expect(periodoQueContiene(quincenal, '2026-03-16')).toEqual({ desde: '2026-03-16', hasta: '2026-03-31' });
    expect(periodoQueContiene(quincenal, '2028-02-20')).toEqual({ desde: '2028-02-16', hasta: '2028-02-29' });
  });

  it('mensual: el mes calendario', () => {
    expect(periodoQueContiene(mensual, '2026-04-17')).toEqual({ desde: '2026-04-01', hasta: '2026-04-30' });
    expect(periodoQueContiene(mensual, '2026-12-31')).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' });
  });

  it('el siguiente período sigue al último; sin último, el de hoy', () => {
    expect(periodoSiguiente(semanal, '2026-01-18', '2026-03-01')).toEqual({ desde: '2026-01-19', hasta: '2026-01-25' });
    expect(periodoSiguiente(quincenal, '2026-01-31', '2026-03-01')).toEqual({
      desde: '2026-02-01',
      hasta: '2026-02-15',
    });
    expect(periodoSiguiente(mensual, null, '2026-03-10')).toEqual({ desde: '2026-03-01', hasta: '2026-03-31' });
  });

  it('reconoce los períodos completos del grupo y rechaza los partidos', () => {
    expect(esPeriodoDelGrupo(semanal, { desde: '2026-01-12', hasta: '2026-01-18' })).toBe(true);
    expect(esPeriodoDelGrupo(semanal, { desde: '2026-01-13', hasta: '2026-01-19' })).toBe(false);
    expect(esPeriodoDelGrupo(quincenal, { desde: '2026-01-01', hasta: '2026-01-31' })).toBe(false);
    expect(esPeriodoDelGrupo(mensual, { desde: '2026-02-01', hasta: '2026-02-28' })).toBe(true);
  });

  it('ayudas de fechas sin zona horaria', () => {
    expect(sumarDias('2026-02-28', 1)).toBe('2026-03-01');
    expect(sumarDias('2026-01-01', -1)).toBe('2025-12-31');
    expect(primerDiaDelMes('2026-07-19')).toBe('2026-07-01');
    expect(ultimoDiaDelMes('2026-02-10')).toBe('2026-02-28');
    expect(diasDelPeriodo({ desde: '2026-01-01', hasta: '2026-01-31' })).toBe(31);
  });
});
