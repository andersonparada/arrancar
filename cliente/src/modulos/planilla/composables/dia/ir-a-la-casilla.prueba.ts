import { describe, expect, it, vi } from 'vitest';
import { CASILLA_MALA, irALaPrimeraCasillaMala } from './ir-a-la-casilla';

describe('ir a la casilla que no se aceptó', () => {
  it('la trae al centro y le pone el foco', () => {
    const casilla = { scrollIntoView: vi.fn(), focus: vi.fn() };
    const querySelector = vi.fn().mockReturnValue(casilla);

    irALaPrimeraCasillaMala({ querySelector });

    expect(querySelector).toHaveBeenCalledWith(CASILLA_MALA);
    expect(casilla.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
    expect(casilla.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('sin ninguna marcada no hace nada', () => {
    expect(() => irALaPrimeraCasillaMala({ querySelector: () => null })).not.toThrow();
  });
});
