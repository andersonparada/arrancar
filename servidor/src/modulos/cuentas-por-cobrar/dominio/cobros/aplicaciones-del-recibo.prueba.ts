import { describe, expect, it } from 'vitest';
import { aplicacionesComoSeEmitieron } from './aplicaciones-del-recibo.js';

describe('las aplicaciones como salieron en el recibo (§24.8-I)', () => {
  it('sigue cada traslado hasta la primera aplicación y respeta el orden original', () => {
    const emitidas = aplicacionesComoSeEmitieron([
      { id: 'uno', cargo: 'CV-1', vigente: false },
      { id: 'dos', cargo: 'CV-2', vigente: false },
      { id: 'uno-b', cargo: 'A-1', vigente: false, trasladadaDeId: 'uno' },
      { id: 'dos-b', cargo: 'A-1', vigente: true, trasladadaDeId: 'dos' },
      { id: 'uno-c', cargo: 'A-2', vigente: true, trasladadaDeId: 'uno-b' },
      { id: 'suelta', cargo: 'CV-3', vigente: false },
    ]);
    expect(emitidas.map(({ cargo, vigente }) => [cargo, vigente])).toEqual([
      ['CV-1', true],
      ['CV-2', true],
    ]);
  });
});
