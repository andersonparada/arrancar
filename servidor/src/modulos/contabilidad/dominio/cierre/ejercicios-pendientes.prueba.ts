import { describe, expect, it } from 'vitest';
import { ejercicioPorCerrar, ejercicioReabrible } from './ejercicios-pendientes.js';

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
