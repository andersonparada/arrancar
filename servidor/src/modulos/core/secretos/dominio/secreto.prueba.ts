import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { Secreto } from './secreto.js';

describe('Secreto', () => {
  const secreto = new Secreto('clave-muy-secreta');

  it('se imprime oculto de todas las formas', () => {
    const salidas = [`${secreto}`, String(secreto), JSON.stringify({ secreto }), inspect({ secreto })];

    for (const salida of salidas) {
      expect(salida).not.toContain('clave-muy-secreta');
      expect(salida).toContain('[oculto]');
    }
  });

  it('solo se ve al pedirlo', () => {
    expect(secreto.revelar()).toBe('clave-muy-secreta');
  });
});
