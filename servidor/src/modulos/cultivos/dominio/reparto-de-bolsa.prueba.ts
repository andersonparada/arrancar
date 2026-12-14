import { describe, expect, it } from 'vitest';
import { repartirBolsa, type CicloParaReparto, type EntradaDeReparto } from './reparto-de-bolsa.js';

/** Una parcela de `m2` metros cuadrados con el factor dado (1 = ocupa todo). */
const parcela = (parcelaId: string, m2: number, factor = 1) => ({
  parcelaId,
  areaCentesimas: m2 * 100,
  factorCentesimas: factor * 100,
});

const ciclo = (cicloId: string, dias: number, parcelas: CicloParaReparto['parcelas']): CicloParaReparto => ({
  cicloId,
  asociadoACicloId: null,
  dias,
  parcelas,
});

/** El mismo ciclo, intercalado en otro principal. */
const asociadoA = (principal: string, asociado: CicloParaReparto): CicloParaReparto => ({
  ...asociado,
  asociadoACicloId: principal,
});

const entrada = (cambios: Partial<EntradaDeReparto>): EntradaDeReparto => ({
  montoCentavos: 100_000,
  base: 'superficie_util_por_dias',
  superficieUtilCentesimas: 10_000 * 100,
  diasDelMes: 30,
  ciclos: [],
  ...cambios,
});

const suma = (lineas: Array<{ montoCentavos: number }>) =>
  lineas.reduce((total, linea) => total + linea.montoCentavos, 0);

describe('repartirBolsa con la superficie útil por días', () => {
  it('toda la finca sembrada el mes completo: todo va a los ciclos', () => {
    const resultado = repartirBolsa(
      entrada({
        ciclos: [ciclo('a', 30, [parcela('p1', 4_000)]), ciclo('b', 30, [parcela('p2', 6_000)])],
      }),
    );

    expect(resultado.lineas.map((l) => l.montoCentavos)).toEqual([40_000, 60_000]);
    expect(resultado.montoNoAbsorbidoCentavos).toBe(0);
  });

  it('la mitad de la finca en descanso: la mitad va a gasto como no absorbido', () => {
    const resultado = repartirBolsa(entrada({ ciclos: [ciclo('a', 30, [parcela('p1', 5_000)])] }));

    expect(resultado.lineas).toEqual([{ cicloId: 'a', baseCalculada: '150000.0000', montoCentavos: 50_000 }]);
    expect(resultado.montoNoAbsorbidoCentavos).toBe(50_000);
  });

  it('un ciclo que empieza a medio mes recibe solo por los días que estuvo', () => {
    const resultado = repartirBolsa(
      entrada({ ciclos: [ciclo('a', 30, [parcela('p1', 5_000)]), ciclo('b', 15, [parcela('p2', 5_000)])] }),
    );

    expect(resultado.lineas.map((l) => l.montoCentavos)).toEqual([50_000, 25_000]);
    expect(resultado.montoNoAbsorbidoCentavos).toBe(25_000);
  });

  it('el último renglón absorbe el redondeo: lo repartido más lo no absorbido es el monto', () => {
    const resultado = repartirBolsa(
      entrada({
        montoCentavos: 100_001,
        ciclos: [
          ciclo('a', 30, [parcela('p1', 3_333)]),
          ciclo('b', 30, [parcela('p2', 3_333)]),
          ciclo('c', 30, [parcela('p3', 3_334)]),
        ],
      }),
    );

    expect(suma(resultado.lineas) + resultado.montoNoAbsorbidoCentavos).toBe(100_001);
    expect(resultado.montoNoAbsorbidoCentavos).toBe(0);
  });

  it('sin ciclos todo es no absorbido', () => {
    const resultado = repartirBolsa(entrada({ ciclos: [] }));

    expect(resultado).toEqual({ lineas: [], montoNoAbsorbidoCentavos: 100_000 });
  });

  it('si lo sembrado pasa de la superficie útil (la parcela cambió), no sobra no absorbido ni se reparte de más', () => {
    const resultado = repartirBolsa(entrada({ ciclos: [ciclo('a', 30, [parcela('p1', 12_000)])] }));

    expect(resultado.lineas.map((l) => l.montoCentavos)).toEqual([100_000]);
    expect(resultado.montoNoAbsorbidoCentavos).toBe(0);
  });
});

describe('repartirBolsa solo sembrado', () => {
  it('reparte todo entre lo sembrado y nada va a gasto', () => {
    const resultado = repartirBolsa(
      entrada({
        base: 'solo_sembrado',
        ciclos: [ciclo('a', 30, [parcela('p1', 2_000)]), ciclo('b', 30, [parcela('p2', 2_000)])],
      }),
    );

    expect(resultado.lineas.map((l) => l.montoCentavos)).toEqual([50_000, 50_000]);
    expect(resultado.montoNoAbsorbidoCentavos).toBe(0);
  });
});

describe('repartirBolsa con ciclos asociados', () => {
  it('el asociado entra con su factor y el principal deja de contar ese m²', () => {
    const principal = ciclo('maiz', 30, [parcela('p1', 10_000)]);
    const asociado = asociadoA('maiz', ciclo('platano', 30, [parcela('p1', 4_000, 0.5)]));

    const resultado = repartirBolsa(entrada({ base: 'solo_sembrado', ciclos: [principal, asociado] }));

    // El plátano ocupa 4 000 × 0.5 = 2 000 m²; el maíz cuenta 10 000 − 2 000 = 8 000 m².
    expect(resultado.lineas.map((l) => [l.cicloId, l.montoCentavos])).toEqual([
      ['maiz', 80_000],
      ['platano', 20_000],
    ]);
  });

  it('un asociado con factor cero no recibe nada', () => {
    const resultado = repartirBolsa(
      entrada({
        base: 'solo_sembrado',
        ciclos: [
          ciclo('maiz', 30, [parcela('p1', 10_000)]),
          asociadoA('maiz', ciclo('sombra', 30, [parcela('p1', 10_000, 0)])),
        ],
      }),
    );

    expect(resultado.lineas.map((l) => l.cicloId)).toEqual(['maiz']);
    expect(resultado.lineas[0]?.montoCentavos).toBe(100_000);
  });
});
