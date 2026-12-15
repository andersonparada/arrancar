import { describe, expect, it } from 'vitest';
import { trasladarCostos } from './traslado-de-costos.js';

const areas = (trasladada: number, origen: number) => ({
  trasladadaCentesimas: trasladada,
  delOrigenCentesimas: origen,
});
const suma = (filas: Array<{ montoCentavos: number }>) => filas.reduce((total, fila) => total + fila.montoCentavos, 0);

describe('trasladarCostos', () => {
  it('pasa la proporción exacta de cada rubro', () => {
    const resultado = trasladarCostos(
      [
        { rubroId: 'a', centavos: 100_000 },
        { rubroId: 'b', centavos: 50_000 },
      ],
      areas(25, 100),
    );

    expect(resultado).toEqual([
      { rubroId: 'a', montoCentavos: 25_000 },
      { rubroId: 'b', montoCentavos: 12_500 },
    ]);
  });

  it('el último rubro absorbe el redondeo: la suma es el redondeo del total', () => {
    const costos = [
      { rubroId: 'a', centavos: 1_001 },
      { rubroId: 'b', centavos: 1_001 },
      { rubroId: 'c', centavos: 1_001 },
    ];

    const resultado = trasladarCostos(costos, areas(1, 3));

    expect(suma(resultado)).toBe(1_001);
    expect(resultado.map((fila) => fila.montoCentavos)).toEqual([334, 333, 334]);
  });

  it('no pasa los rubros sin saldo ni deja renglones en cero', () => {
    const resultado = trasladarCostos(
      [
        { rubroId: 'a', centavos: -500 },
        { rubroId: 'b', centavos: 1 },
        { rubroId: 'c', centavos: 10_000 },
      ],
      areas(1, 10),
    );

    expect(resultado).toEqual([{ rubroId: 'c', montoCentavos: 1_000 }]);
  });

  it('aguanta montos y áreas muy grandes sin perder centavos', () => {
    const resultado = trasladarCostos([{ rubroId: 'a', centavos: 99_999_999_999_999 }], areas(3, 4));

    expect(suma(resultado)).toBe(74_999_999_999_999);
  });

  it('sin costos no hay renglones', () => {
    expect(trasladarCostos([], areas(1, 2))).toEqual([]);
  });
});
