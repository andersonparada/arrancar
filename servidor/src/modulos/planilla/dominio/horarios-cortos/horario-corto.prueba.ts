import { describe, expect, it } from 'vitest';
import { diaIso, exigirHorarioBienEscrito, horarioQueRige, type HorarioCorto } from './horario-corto.js';

const fila = (cambios: Partial<HorarioCorto>): HorarioCorto => ({
  id: 'x',
  cuadrillaId: null,
  diaDeLaSemana: 6,
  modo: 'corto',
  horas: '4.00',
  vigenteDesde: '2026-01-01',
  estado: 'vigente',
  ...cambios,
});

const rige = (filas: HorarioCorto[], fecha = '2026-03-07') =>
  horarioQueRige(filas, { cuadrillaId: 'c', diaDeLaSemana: 6, fecha });

describe('el horario que rige', () => {
  it('el día de la semana va de lunes (1) a domingo (7)', () => {
    expect([diaIso('2026-03-02'), diaIso('2026-03-07'), diaIso('2026-03-08')]).toEqual([1, 6, 7]);
  });

  it('sin nada definido se pregunta', () => {
    expect(rige([])).toMatchObject({ modo: 'se_pregunta', horas: null });
    expect(rige([fila({ diaDeLaSemana: 5 })])).toMatchObject({ modo: 'se_pregunta' });
  });

  it('el de la cuadrilla manda sobre el de la empresa', () => {
    const filas = [fila({}), fila({ cuadrillaId: 'c', horas: '5.00' }), fila({ cuadrillaId: 'otra', horas: '6.00' })];

    expect(rige(filas)).toMatchObject({ horas: '5.00', deLaCuadrilla: true });
  });

  it('«como la empresa» devuelve el de la empresa', () => {
    const filas = [
      fila({}),
      fila({ cuadrillaId: 'c', horas: '5.00' }),
      fila({ cuadrillaId: 'c', modo: 'como_la_empresa', horas: null, vigenteDesde: '2026-02-01' }),
    ];

    expect(rige(filas)).toMatchObject({ horas: '4.00', deLaCuadrilla: false });
    expect(rige(filas, '2026-01-15')).toMatchObject({ horas: '5.00' });
  });

  it('una fecha futura o un anulado no rigen', () => {
    const filas = [
      fila({}),
      fila({ horas: '6.00', vigenteDesde: '2026-04-01' }),
      fila({ horas: '7.00', vigenteDesde: '2026-02-01', estado: 'anulado' }),
    ];

    expect(rige(filas)).toMatchObject({ horas: '4.00', vigenteDesde: '2026-01-01' });
    expect(rige(filas, '2026-04-04')).toMatchObject({ horas: '6.00' });
  });

  it('rechaza horas sin día corto, 8 o más horas y «como la empresa» en la empresa', () => {
    const mal = [
      { cuadrillaId: null, modo: 'corto' as const, horas: null },
      { cuadrillaId: null, modo: 'todo_el_dia' as const, horas: '4' },
      { cuadrillaId: null, modo: 'corto' as const, horas: '8' },
      { cuadrillaId: null, modo: 'como_la_empresa' as const, horas: null },
    ];

    for (const uno of mal) expect(() => exigirHorarioBienEscrito(uno)).toThrow();
  });
});
