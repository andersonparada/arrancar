import { describe, expect, it } from 'vitest';
import { avisoDeDivisionesDeMas, type UnidadParaMostrar } from './aviso-de-divisiones.js';

const factores = { metrosPorVara: 0.835905, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 645816 };
const hectareas: UnidadParaMostrar = { unidad: 'hectarea', varasPorLadoDeCuerda: 25, factores };

const deMas = (divisionesCentesimas: number) => ({
  madreId: 't',
  nombre: 'El Rosario',
  madreCentesimas: 100_000_000,
  divisionesCentesimas,
});

describe('el aviso de divisiones que miden más que el terreno', () => {
  it('dice las dos cifras en la unidad de la empresa', () => {
    expect(avisoDeDivisionesDeMas(deMas(104_000_000), hectareas)).toBe(
      'Las divisiones de El Rosario suman 104 ha y el terreno mide 100 ha. Revise sus medidas.',
    );
    expect(avisoDeDivisionesDeMas(deMas(104_000_000), { ...hectareas, unidad: 'manzana' })).toContain('mz');
  });

  it('no avisa si la diferencia no se ve en esa unidad', () => {
    expect(avisoDeDivisionesDeMas(deMas(100_000_001), hectareas)).toBeNull();
  });
});
