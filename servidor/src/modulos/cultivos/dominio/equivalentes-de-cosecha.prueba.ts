import { describe, expect, it } from 'vitest';
import { clasesDeRenglones, equivalentesDelPrincipal } from './equivalentes-de-cosecha.js';
import { PrecioDeReferenciaFaltante } from './errores-de-cosechas.js';
import type { ProductoParaRepartir } from './reparto-conjunto.js';

const producto = (cambios: Partial<ProductoParaRepartir>): ProductoParaRepartir => ({
  papel: 'principal',
  cantidad: 100_000n,
  precioMicro: null,
  costosDeVentaCentesimas: 0,
  ...cambios,
});

describe('equivalentesDelPrincipal', () => {
  it('el principal cuenta su cantidad y el subproducto no cuenta', () => {
    const sub = producto({ papel: 'subproducto', precioMicro: 5_000_000n });

    expect(equivalentesDelPrincipal([producto({}), sub], null)).toBe(100_000n);
  });

  it('un coproducto cuenta su cantidad por su precio entre el del principal, solo o junto con el principal', () => {
    const frijol = producto({ papel: 'coproducto', cantidad: 20_000n, precioMicro: 600_000_000n });

    expect(equivalentesDelPrincipal([frijol], 200_000_000n)).toBe(60_000n);
    expect(equivalentesDelPrincipal([producto({}), frijol], 200_000_000n)).toBe(160_000n);
  });

  it('sin el precio del coproducto o del principal no se puede cosechar un coproducto', () => {
    const frijol = producto({ papel: 'coproducto', precioMicro: 600_000_000n });

    expect(() => equivalentesDelPrincipal([frijol], null)).toThrow(PrecioDeReferenciaFaltante);
    expect(() => equivalentesDelPrincipal([producto({ papel: 'coproducto' })], 1n)).toThrow(PrecioDeReferenciaFaltante);
  });
});

describe('clasesDeRenglones', () => {
  it('cuenta los renglones por papel', () => {
    const clases = clasesDeRenglones([
      producto({}),
      producto({ papel: 'coproducto' }),
      producto({ papel: 'subproducto' }),
      producto({ papel: 'subproducto' }),
    ]);

    expect(clases).toEqual({ principales: 1, coproductos: 1, subproductos: 2 });
  });
});
