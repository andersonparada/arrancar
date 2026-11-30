import { describe, expect, it } from 'vitest';
import { LimiteDeIntentosEnMemoria } from './limite-de-intentos-en-memoria.js';

function limiteConReloj() {
  const reloj = { ahora: 1_000_000 };
  const limite = new LimiteDeIntentosEnMemoria({ maximo: 2, ventanaEnSegundos: 60, ahora: () => reloj.ahora });
  return { limite, reloj };
}

describe('LimiteDeIntentosEnMemoria', () => {
  it('deja intentar mientras no se llegue al máximo', async () => {
    const { limite } = limiteConReloj();
    await limite.registrarFallo('a');

    expect(await limite.segundosDeEspera('a')).toBeNull();
  });

  it('en el máximo dice cuántos segundos faltan para que salga el fallo más viejo', async () => {
    const { limite, reloj } = limiteConReloj();
    await limite.registrarFallo('a');
    reloj.ahora += 20_000;
    await limite.registrarFallo('a');

    expect(await limite.segundosDeEspera('a')).toBe(40);
  });

  it('pasada la ventana la clave queda libre otra vez', async () => {
    const { limite, reloj } = limiteConReloj();
    await limite.registrarFallo('a');
    await limite.registrarFallo('a');
    reloj.ahora += 61_000;

    expect(await limite.segundosDeEspera('a')).toBeNull();
  });

  it('limpiar y las otras claves no se afectan entre sí', async () => {
    const { limite } = limiteConReloj();
    await limite.registrarFallo('a');
    await limite.registrarFallo('a');
    await limite.limpiar('a');

    expect(await limite.segundosDeEspera('a')).toBeNull();
    expect(await limite.segundosDeEspera('b')).toBeNull();
  });

  it('reservar revisa y anota a la vez: solo caben tantas reservas como el máximo, aun a la vez', async () => {
    const { limite } = limiteConReloj();

    const esperas = await Promise.all([1, 2, 3, 4, 5].map(() => limite.reservar('a')));

    expect(esperas.filter((espera) => espera === null)).toHaveLength(2);
    expect(esperas.filter((espera) => espera !== null)).toEqual([60, 60, 60]);
  });

  it('liberar devuelve la última reserva y no falla si no hay ninguna', async () => {
    const { limite } = limiteConReloj();
    await limite.liberar('a');
    await limite.reservar('a');
    await limite.reservar('a');
    await limite.liberar('a');

    expect(await limite.reservar('a')).toBeNull();
    expect(await limite.reservar('a')).not.toBeNull();
  });
});
