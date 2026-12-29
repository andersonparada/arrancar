import { describe, expect, it } from 'vitest';
import { certificadoresBloqueados } from './interruptor-de-envio.js';

const claves = ['simulador', 'infile'];

describe('interruptor del envío', () => {
  it.each([
    [false, false],
    [false, true],
    [true, false],
  ])('producción %s y habilitado %s: solo el simulador', (esProduccion, habilitado) => {
    expect(certificadoresBloqueados(claves, { esProduccion, habilitado })).toEqual(['infile']);
  });

  it('en producción y habilitado salen todos', () => {
    expect(certificadoresBloqueados(claves, { esProduccion: true, habilitado: true })).toEqual([]);
  });
});
