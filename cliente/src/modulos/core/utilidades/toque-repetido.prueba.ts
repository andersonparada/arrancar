import { describe, expect, it } from 'vitest';
import { esToqueRepetido, MARGEN_DE_TOQUE_REPETIDO_MS } from './toque-repetido';

describe('el segundo toque de un doble toque', () => {
  it('no confirma lo que acaba de aparecer bajo el dedo', () => {
    expect(esToqueRepetido(1000, 1150)).toBe(true);
  });

  it('pasado el margen, el toque es una respuesta', () => {
    expect(esToqueRepetido(1000, 1000 + MARGEN_DE_TOQUE_REPETIDO_MS)).toBe(false);
  });
});
