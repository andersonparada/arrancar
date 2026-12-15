import { describe, expect, it } from 'vitest';
import { produccionEnEquivalentes } from './produccion-en-equivalentes.js';

/** El principal a Q200 y el frijol a Q600: cada unidad de frijol vale tres del principal. */
const PRINCIPAL = 200_000_000n;
const FRIJOL = 600_000_000n;

describe('produccionEnEquivalentes', () => {
  it('cuenta la esperada y la cosechada del principal y de cada coproducto por su precio relativo', () => {
    const resultado = produccionEnEquivalentes({
      principal: { esperada: 1_000_000n, cosechada: 400_000n, precioMicro: PRINCIPAL },
      coproductos: [{ precioMicro: FRIJOL, esperado: 200_000n, cosechado: 100_000n }],
    });

    expect(resultado).toEqual({
      esperada: 1_600_000n,
      cosechada: 700_000n,
      faltaLaDelPrincipal: false,
      faltaLaDeUnCoproducto: false,
    });
  });

  it('sin la esperada del coproducto no hay esperada total, pero lo cosechado sí cuenta', () => {
    const resultado = produccionEnEquivalentes({
      principal: { esperada: 1_000_000n, cosechada: 0n, precioMicro: PRINCIPAL },
      coproductos: [{ precioMicro: FRIJOL, esperado: null, cosechado: 100_000n }],
    });

    expect(resultado).toMatchObject({ esperada: null, cosechada: 300_000n, faltaLaDeUnCoproducto: true });
    expect(resultado.faltaLaDelPrincipal).toBe(false);
  });

  it('sin la esperada del principal no hay esperada total', () => {
    const resultado = produccionEnEquivalentes({
      principal: { esperada: null, cosechada: 0n, precioMicro: PRINCIPAL },
      coproductos: [{ precioMicro: FRIJOL, esperado: 200_000n, cosechado: 0n }],
    });

    expect(resultado).toMatchObject({ esperada: null, faltaLaDelPrincipal: true, faltaLaDeUnCoproducto: false });
  });

  it('sin coproductos es la del principal', () => {
    const resultado = produccionEnEquivalentes({
      principal: { esperada: 1_000_000n, cosechada: 10n, precioMicro: PRINCIPAL },
      coproductos: [],
    });

    expect(resultado).toMatchObject({ esperada: 1_000_000n, cosechada: 10n });
  });
});
