import { describe, expect, it } from 'vitest';
import { avisoDeEliminacion, textoDeEliminacion } from './textos-de-eliminacion';

describe('textos de eliminación', () => {
  it('hablan del corte en tarjeta y del mes en las demás', () => {
    expect(avisoDeEliminacion(true)).toContain('corte');
    expect(avisoDeEliminacion(false)).toContain('mes');
    expect(textoDeEliminacion(true)).toContain('corte');
    expect(textoDeEliminacion(false)).toContain('mes');
  });
});
