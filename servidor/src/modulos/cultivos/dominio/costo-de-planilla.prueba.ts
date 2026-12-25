import { describe, expect, it } from 'vitest';
import { lineasDeCostoDePlanilla, netoDe, partirEntreLabores } from './costo-de-planilla.js';

const importes = { salarialCentavos: 1001, cargasCentavos: 100, sinIgssCentavos: 0, liberacionesCentavos: 50 };

describe('el costo de una planilla en la siembra', () => {
  it('suma salario y cargas y resta las liberaciones', () => {
    expect(netoDe(importes)).toBe(1051);
  });

  it('entre dos labores va en proporción a sus jornales, sin perder centavos', () => {
    const partes = partirEntreLabores(importes, [1, 1]);

    expect(partes.map((p) => p.salarialCentavos)).toEqual([501, 500]);
    expect(partes.reduce((suma, p) => suma + netoDe(p), 0)).toBe(1051);
  });

  it('sin jornales en ninguna, a partes iguales', () => {
    expect(partirEntreLabores(importes, [0, 0]).map((p) => p.cargasCentavos)).toEqual([50, 50]);
  });

  it('junta por finca, cultivo y bolsa, y calla lo que queda en cero', () => {
    const linea = { localidadId: 'f', cultivoId: 'maiz', claseDeCiclo: 'anual', aBolsa: false };

    const lineas = lineasDeCostoDePlanilla([
      { ...linea, montoCentavos: 100 },
      { ...linea, montoCentavos: 50 },
      { ...linea, cultivoId: null, claseDeCiclo: null, aBolsa: true, montoCentavos: 20 },
      { ...linea, cultivoId: 'cafe', montoCentavos: 0 },
    ]);

    expect(lineas.map((l) => [l.aBolsa, l.montoCentavos])).toEqual([
      [false, 150],
      [true, 20],
    ]);
  });
});
