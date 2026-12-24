import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CASILLA_MALA, irALaPrimeraCasillaMala, seleccionarAlEntrar } from './ir-a-la-casilla';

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

describe('al entrar a una casilla de número', () => {
  class Entrada {
    select = vi.fn();
    constructor(private readonly decimal: boolean) {}
    matches = () => this.decimal;
  }
  beforeEach(() => {
    vi.stubGlobal('HTMLInputElement', Entrada);
    vi.stubGlobal('requestAnimationFrame', (despues: () => void) => despues());
  });
  afterEach(() => vi.unstubAllGlobals());
  const entrar = (target: unknown) => seleccionarAlEntrar({ target } as unknown as Event);

  it('selecciona lo que tiene, para que lo escrito lo reemplace', () => {
    const casilla = new Entrada(true);
    entrar(casilla);
    expect(casilla.select).toHaveBeenCalledOnce();
  });

  it('no toca una casilla de texto ni lo que no es casilla', () => {
    const texto = new Entrada(false);
    entrar(texto);
    expect(texto.select).not.toHaveBeenCalled();
    expect(() => entrar({})).not.toThrow();
  });
});
