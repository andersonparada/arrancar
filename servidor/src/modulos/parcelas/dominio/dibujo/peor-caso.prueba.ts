import { describe, expect, it } from 'vitest';
import { avisosDelPlano } from './avisos-del-plano.js';
import { rectangulo } from './figuras-de-prueba.soporte.js';
import type { MultiPoligono } from './geometria.js';
import { simplificarGeometria } from './simplificar-geometria.js';

/** Zigzag de amplitud decreciente sin cruces: cada vuelta de Douglas-Peucker descarta un solo vértice. */
function zigzag(): MultiPoligono {
  const dientes = Array.from({ length: 1990 }, (_, i) => {
    const [x0, y0] = [i * 8, i % 2 === 0 ? 0 : (1990 - i) * 0.02 + 3];
    return rectangulo({ x: x0, y: y0, ancho: 1, alto: 1 })[0]!;
  });
  const [, , arribaDerecha, arribaIzquierda] = rectangulo({ x: 0, y: -500, ancho: 15_920, alto: 100 });
  const anillo = [...dientes, arribaDerecha!, arribaIzquierda!, dientes[0]!];
  return { type: 'MultiPolygon', coordinates: [[anillo]] };
}

describe('plano con la forma que más cuesta simplificar', () => {
  it('40 parcelas en zigzag se simplifican y comparan sin ocupar el servidor', () => {
    const geometria = zigzag();
    const figuras = Array.from({ length: 40 }, (_, i) => ({
      parcelaId: `P${i}`,
      madreId: null,
      codigo: `P${i}`,
      precisionM: 5,
      geometria,
    }));
    const inicio = performance.now();

    avisosDelPlano(figuras);
    for (const figura of figuras) simplificarGeometria(figura.geometria);

    expect(performance.now() - inicio).toBeLessThan(3_000);
  });
});
