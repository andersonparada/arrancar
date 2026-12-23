import { describe, expect, it } from 'vitest';
import type { Jornada } from '../../servicios/jornadas.api';
import { accionesDeLaJornada, ordenarJornadas, porQueNoCambia } from './situaciones';

const jornada = (fecha: string, situacion: Jornada['situacion']) => ({ fecha, situacion }) as Jornada;

describe('jornadas de cuadrilla', () => {
  it('pone primero las sin repartir, la más antigua arriba', () => {
    const lista = [
      jornada('2026-12-01', 'repartida'),
      jornada('2026-12-05', 'sin_repartir'),
      jornada('2026-12-09', 'repartida'),
      jornada('2026-12-02', 'sin_repartir'),
    ];
    expect(ordenarJornadas(lista).map((j) => j.fecha)).toEqual([
      '2026-12-02',
      '2026-12-05',
      '2026-12-09',
      '2026-12-01',
    ]);
  });

  it('una jornada en planilla no se reparte ni se cambia, y dice cómo seguir', () => {
    expect(accionesDeLaJornada('en_planilla_calculada')).toEqual({ repartir: false, cambiar: false });
    expect(porQueNoCambia('en_planilla_calculada')).toContain('borrador');
    expect(accionesDeLaJornada('de_contratista')).toEqual({ repartir: false, cambiar: true });
  });
});
