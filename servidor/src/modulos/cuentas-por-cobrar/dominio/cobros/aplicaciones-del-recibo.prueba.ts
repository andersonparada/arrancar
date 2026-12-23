import { describe, expect, it } from 'vitest';
import { aplicacionesComoSeEmitieron } from './aplicaciones-del-recibo.js';

describe('aplicacionesComoSeEmitieron', () => {
  it('muestra lo que nació con el recibo, aunque ya no esté vigente, y nada de lo posterior', () => {
    const emitidas = aplicacionesComoSeEmitieron([
      { id: 'uno', vigente: false, alEmitirse: true },
      { id: 'uno-b', vigente: true, alEmitirse: false, trasladadaDeId: 'uno' },
      { id: 'dos', vigente: true, alEmitirse: true },
      { id: 'despues', vigente: true, alEmitirse: false },
    ]);
    expect(emitidas.map(({ id, vigente }) => [id, vigente])).toEqual([
      ['uno', true],
      ['dos', true],
    ]);
  });
});
