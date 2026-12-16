import { describe, expect, it } from 'vitest';
import type { CorteDeCabezas, MovimientoDeCabezas } from './cabezas-del-hato.js';
import { armarMortalidad } from './mortalidad.js';

const corte = (cabezas: number, cambios: Partial<CorteDeCabezas> = {}): CorteDeCabezas => ({
  ...{ localidadId: 'f1', especie: 'bovino', categoria: 'vaca', propiedad: 'propio', cabezas },
  ...cambios,
});

const muerte = (causa: string, cambios: Partial<MovimientoDeCabezas> = {}): MovimientoDeCabezas => ({
  ...{ tipo: 'muerte', fecha: '2026-05-01', localidadId: 'f1', especie: 'bovino', categoria: 'vaca' },
  ...{ propiedad: 'propio', causa, cabezas: 1 },
  ...cambios,
});

describe('armarMortalidad', () => {
  it('el porcentaje es sobre el promedio entre el inicio y el final, con la fila total y cada causa', () => {
    const grupos = armarMortalidad({
      inicial: [corte(10)],
      final: [corte(10)],
      movimientos: [muerte('enfermedad'), muerte('enfermedad'), muerte('accidente')],
    });

    const filas = grupos[0]?.filas;
    expect(filas?.[0]).toMatchObject({ causa: null, muertes: 3, promedioDeCabezas: 10, porcentaje: 30 });
    expect(filas?.find((f) => f.causa === 'enfermedad')).toMatchObject({ muertes: 2, porcentaje: 20 });
    expect(grupos[0]?.totalDeMuertes).toBe(3);
  });

  it('sin cabezas en el promedio el porcentaje es nulo, y lo que no es muerte no cuenta', () => {
    const grupos = armarMortalidad({
      inicial: [],
      final: [],
      movimientos: [muerte('rayo'), { ...muerte('x'), tipo: 'venta' }],
    });

    expect(grupos[0]?.filas[0]).toMatchObject({ muertes: 1, promedioDeCabezas: 0, porcentaje: null });
  });
});
