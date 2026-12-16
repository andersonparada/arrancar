import { describe, expect, it } from 'vitest';
import { gananciaPorAnimal, type PesajeParaGanancia } from './ganancia-de-peso.js';

const pesaje = (animalId: string, fecha: string, pesoKg: number): PesajeParaGanancia => ({
  ...{ animalId, arete: animalId, categoria: 'novillo', loteNombre: null, localidadNombre: 'Finca' },
  ...{ fecha, pesoKg },
});

describe('gananciaPorAnimal', () => {
  it('toma el primer y el último pesaje del período por animal, ordenados por arete', () => {
    const ganancias = gananciaPorAnimal([
      pesaje('b', '2026-03-01', 300),
      pesaje('a', '2026-03-31', 330),
      pesaje('a', '2026-03-01', 300),
      pesaje('a', '2026-03-15', 310),
    ]);

    expect(ganancias.map((g) => g.arete)).toEqual(['a', 'b']);
    expect(ganancias[0]).toMatchObject({ pesajes: 3, pesoInicialKg: 300, pesoFinalKg: 330, dias: 30 });
    expect(ganancias[0]?.gananciaDiariaKg).toBe(1);
  });

  it('con un solo pesaje no hay ganancia', () => {
    expect(gananciaPorAnimal([pesaje('a', '2026-03-01', 300)])[0]?.gananciaDiariaKg).toBeNull();
  });
});
