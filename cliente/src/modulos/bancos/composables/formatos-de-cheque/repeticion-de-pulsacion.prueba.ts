import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearRepetidor } from './repeticion-de-pulsacion';

describe('crearRepetidor (mantener apretado en la cruz del celular)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('hace la acción al apretar y no repite si se suelta pronto', () => {
    const accion = vi.fn();
    const repetidor = crearRepetidor(accion);
    repetidor.iniciar();
    vi.advanceTimersByTime(399);
    repetidor.detener();
    vi.advanceTimersByTime(2000);
    expect(accion).toHaveBeenCalledTimes(1);
  });

  it('tras 400 ms repite cada 150 ms', () => {
    const accion = vi.fn();
    const repetidor = crearRepetidor(accion);
    repetidor.iniciar();
    vi.advanceTimersByTime(400);
    expect(accion).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(150);
    expect(accion).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(300);
    expect(accion).toHaveBeenCalledTimes(4);
    repetidor.detener();
  });

  it('al soltar deja de repetir', () => {
    const accion = vi.fn();
    const repetidor = crearRepetidor(accion);
    repetidor.iniciar();
    vi.advanceTimersByTime(1000);
    repetidor.detener();
    const llamadas = accion.mock.calls.length;
    vi.advanceTimersByTime(1000);
    expect(accion).toHaveBeenCalledTimes(llamadas);
  });

  it('apretar otra vez sin soltar no duplica la repetición', () => {
    const accion = vi.fn();
    const repetidor = crearRepetidor(accion);
    repetidor.iniciar();
    repetidor.iniciar();
    vi.advanceTimersByTime(550);
    expect(accion).toHaveBeenCalledTimes(3);
    repetidor.detener();
  });
});
