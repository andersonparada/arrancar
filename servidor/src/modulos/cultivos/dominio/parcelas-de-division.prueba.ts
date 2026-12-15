import { describe, expect, it } from 'vitest';
import { DivisionInvalida } from './errores-de-divisiones.js';
import { devolverParcelas, dividirParcelas } from './parcelas-de-division.js';
import type { ParcelaDeCiclo } from './parcelas-de-siembra.js';

const parcela = (parcelaId: string, areaSembradaCentesimas: number, factorDeOcupacion = '1'): ParcelaDeCiclo => ({
  parcelaId,
  areaSembradaCentesimas,
  cantidadOriginal: '1',
  unidadOriginal: 'manzana',
  varasPorLadoDeCuerda: null,
  factorDeOcupacion,
});

describe('dividirParcelas', () => {
  it('rebaja el área del origen y entrega la parte al nuevo con el factor del origen', () => {
    const origen = [parcela('a', 1000, '0.5'), parcela('b', 500)];

    const resultado = dividirParcelas(origen, [parcela('a', 400)]);

    expect(resultado.trasladadaCentesimas).toBe(400);
    expect(resultado.delOrigenCentesimas).toBe(1500);
    expect(resultado.nuevas).toEqual([expect.objectContaining({ parcelaId: 'a', areaSembradaCentesimas: 400 })]);
    expect(resultado.nuevas[0]?.factorDeOcupacion).toBe('0.5');
    expect(resultado.quedan).toEqual([
      expect.objectContaining({ parcelaId: 'a', areaSembradaCentesimas: 600, cantidadOriginal: null }),
      expect.objectContaining({ parcelaId: 'b', areaSembradaCentesimas: 500 }),
    ]);
  });

  it('una parcela que pasa completa sale del origen', () => {
    const resultado = dividirParcelas([parcela('a', 1000), parcela('b', 500)], [parcela('b', 500)]);

    expect(resultado.quedan.map((p) => p.parcelaId)).toEqual(['a']);
  });

  it('rechaza pasar todo el área, una parcela ajena, más de lo que hay o repetir', () => {
    const origen = [parcela('a', 1000)];

    expect(() => dividirParcelas(origen, [parcela('a', 1000)])).toThrow(DivisionInvalida);
    expect(() => dividirParcelas(origen, [parcela('z', 10)])).toThrow(DivisionInvalida);
    expect(() => dividirParcelas(origen, [parcela('a', 1001)])).toThrow(DivisionInvalida);
    expect(() => dividirParcelas(origen, [parcela('a', 1), parcela('a', 2)])).toThrow(DivisionInvalida);
    expect(() => dividirParcelas(origen, [])).toThrow(DivisionInvalida);
  });
});

describe('devolverParcelas', () => {
  it('suma el área de las que el origen conserva y agrega las que salieron completas', () => {
    const resultado = devolverParcelas([parcela('a', 600)], [parcela('a', 400), parcela('b', 500)]);

    expect(resultado.map((p) => [p.parcelaId, p.areaSembradaCentesimas])).toEqual([
      ['a', 1000],
      ['b', 500],
    ]);
  });
});
