import { describe, expect, it } from 'vitest';
import { cargaPorHectarea, unidadesAnimal } from './carga-animal.js';

const KG = 450;

describe('carga animal', () => {
  it('suma las unidades por el peso típico de cada categoría', () => {
    const resultado = unidadesAnimal({
      kgPorUnidadAnimal: KG,
      grupos: [
        { especie: 'bovino', categoria: 'vaca', cabezas: 10 },
        { especie: 'bovino', categoria: 'ternero', cabezas: 3 },
      ],
    });

    expect(resultado).toEqual({ cabezas: 13, unidadesAnimal: 10.8 });
  });

  it('el peso del último pesaje manda sobre el típico', () => {
    const grupos = [{ especie: 'bovino', categoria: 'vaca', cabezas: 2, pesoKg: 900 }] as const;

    expect(unidadesAnimal({ kgPorUnidadAnimal: KG, grupos }).unidadesAnimal).toBe(4);
  });

  it('el búfalo pesa más que el bovino de su misma categoría', () => {
    const de = (especie: 'bovino' | 'bubalino') =>
      unidadesAnimal({ kgPorUnidadAnimal: KG, grupos: [{ especie, categoria: 'toro', cabezas: 1 }] });

    expect(de('bubalino').unidadesAnimal).toBeGreaterThan(de('bovino').unidadesAnimal);
  });

  it('las especies que no pastorean no cuentan', () => {
    const resultado = unidadesAnimal({
      kgPorUnidadAnimal: KG,
      grupos: [
        { especie: 'ave', categoria: 'gallina', cabezas: 500, pesoKg: 2 },
        { especie: 'porcino', categoria: 'cerda', cabezas: 20, pesoKg: 200 },
      ],
    });

    expect(resultado).toEqual({ cabezas: 0, unidadesAnimal: 0 });
  });

  it('una categoría sin peso conocido cuenta sus cabezas pero no unidades', () => {
    const grupos = [{ especie: 'equino', categoria: 'categoria_sin_peso', cabezas: 2 }] as const;

    expect(unidadesAnimal({ kgPorUnidadAnimal: KG, grupos })).toEqual({ cabezas: 2, unidadesAnimal: 0 });
  });

  it('ovejas y caballos pesan según su categoría', () => {
    const de = (especie: 'ovino' | 'equino', categoria: string, cabezas: number) =>
      unidadesAnimal({ kgPorUnidadAnimal: KG, grupos: [{ especie, categoria, cabezas }] }).unidadesAnimal;

    expect(de('ovino', 'oveja', 100)).toBe(7.78);
    expect(de('equino', 'caballo', 10)).toBe(6.67);
  });

  it('la carga por hectárea usa la superficie útil y no inventa un resultado sin ella', () => {
    expect(cargaPorHectarea(10, '20000.00')).toBe(5);
    expect(cargaPorHectarea(10, '0')).toBeNull();
    expect(cargaPorHectarea(10, null)).toBeNull();
  });
});
