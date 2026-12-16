import { describe, expect, it } from 'vitest';
import { armarGanadoAjeno, type TramoDeGanadoAjeno } from './ganado-ajeno.js';

const tramo = (cambios: Partial<TramoDeGanadoAjeno>): TramoDeGanadoAjeno => ({
  ...{ animalId: 'a1', arete: 'T-1', especie: 'bovino', categoria: 'vaca', localidadId: 'f1' },
  ...{ propietarioId: 'p1', propietario: 'Don Mario', propiedad: 'de_tercero', porcentajePropio: null },
  ...{ entrada: '2026-01-01', salida: null, dias: 30 },
  ...cambios,
});

describe('armarGanadoAjeno', () => {
  it('suma cabezas-día y cabezas-mes por propietario y reparte por categoría', () => {
    const [fila] = armarGanadoAjeno([
      tramo({}),
      tramo({ animalId: 'a2', arete: 'T-2', categoria: 'ternero', dias: 15 }),
    ]);

    expect(fila).toMatchObject({ cabezas: 2, cabezasDia: 45, cabezasMes: 1.5, criasAlPie: 15 });
    expect(fila?.porCategoria).toEqual([
      { categoria: 'ternero', cabezasDia: 15 },
      { categoria: 'vaca', cabezasDia: 30 },
    ]);
  });

  it('un animal que cambia de categoría en el período es una cabeza con una sola entrada y su salida', () => {
    const [fila] = armarGanadoAjeno([
      tramo({ categoria: 'ternero', dias: 10, salida: '2026-06-01' }),
      tramo({ categoria: 'destete_macho', dias: 20, salida: '2026-06-01' }),
    ]);

    expect(fila?.cabezas).toBe(1);
    expect(fila?.animales[0]).toMatchObject({
      cabezasDia: 30,
      criasAlPie: 10,
      entrada: '2026-01-01',
      salida: '2026-06-01',
    });
  });

  it('el mismo animal en dos fincas queda en dos filas, una por finca', () => {
    const filas = armarGanadoAjeno([tramo({ dias: 5 }), tramo({ localidadId: 'f2', entrada: '2026-01-06', dias: 25 })]);

    expect(filas.map((f) => [f.localidadId, f.cabezasDia])).toEqual([
      ['f1', 5],
      ['f2', 25],
    ]);
  });
});
