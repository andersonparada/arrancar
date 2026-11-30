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
});
