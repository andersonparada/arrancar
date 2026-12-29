import { describe, expect, it } from 'vitest';
import {
  ejercicioPorCerrar,
  ejercicioReabrible,
  exigirElAnioAnteriorParaDiciembre,
  hallazgoDeDiciembreAbierto,
} from './ejercicios-pendientes.js';

const el13 = (ejercicio: number, estado: 'abierto' | 'cerrado' | 'definitivo') => ({ ejercicio, mes: 13, estado });

describe('qué año toca cerrar y cuál se puede reabrir', () => {
  it('toca el año terminado más antiguo sin cerrar, nunca el que corre', () => {
    const datos = { fechaDeInicio: '2025-03-01', hoy: '2027-01-02' };

    expect(ejercicioPorCerrar({ ...datos, periodos: [] })).toBe(2025);
    expect(ejercicioPorCerrar({ ...datos, periodos: [el13(2025, 'definitivo'), el13(2026, 'abierto')] })).toBe(2026);
    expect(ejercicioPorCerrar({ ...datos, periodos: [el13(2025, 'cerrado'), el13(2026, 'cerrado')] })).toBeNull();
  });

  it('solo se reabre si lo último cerrado es el período de cierre y no es definitivo', () => {
    const ultimo = { ejercicio: 2026, mes: 13 };

    expect(ejercicioReabrible([el13(2026, 'cerrado')], ultimo)).toBe(2026);
    expect(ejercicioReabrible([el13(2026, 'definitivo')], ultimo)).toBeNull();
    expect(ejercicioReabrible([el13(2026, 'cerrado')], { ejercicio: 2027, mes: 1 })).toBeNull();
    expect(ejercicioReabrible([], null)).toBeNull();
  });
});

describe('el orden entre años', () => {
  const fechaDeInicio = '2026-01-01';

  it('diciembre exige el año anterior cerrado; los demás meses y el primer año, no', () => {
    const exigir = (ejercicio: number, mes: number, periodos = [el13(2026, 'abierto')]) =>
      exigirElAnioAnteriorParaDiciembre({ clave: { ejercicio, mes }, periodos, fechaDeInicio });

    expect(() => exigir(2027, 12)).toThrow('2026');
    expect(() => exigir(2027, 12, [el13(2026, 'cerrado')])).not.toThrow();
    expect(() => exigir(2027, 11)).not.toThrow();
    expect(() => exigir(2026, 12)).not.toThrow();
  });

  it('enero con diciembre anterior abierto avisa', () => {
    const avisos = (ejercicio: number, mes: number, estado: 'abierto' | 'cerrado' = 'abierto') =>
      hallazgoDeDiciembreAbierto({
        clave: { ejercicio, mes },
        periodos: [{ ejercicio: ejercicio - 1, mes: 12, estado }],
        fechaDeInicio,
      }).map(({ codigo }) => codigo);

    expect(avisos(2027, 1)).toEqual(['diciembre_anterior_abierto']);
    expect(avisos(2027, 1, 'cerrado')).toEqual([]);
    expect(avisos(2027, 2)).toEqual([]);
    expect(avisos(2026, 1)).toEqual([]);
  });
});
