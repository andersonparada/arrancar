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
  it('el porcentaje es sobre las que estaban o entraron, con la fila total y cada causa', () => {
    const grupos = armarMortalidad({
      inicial: [corte(10)],
      movimientos: [muerte('enfermedad'), muerte('enfermedad'), muerte('accidente')],
    });

    const filas = grupos[0]?.filas;
    expect(filas?.[0]).toMatchObject({ causa: null, muertes: 3, cabezasQueEstuvieron: 10, porcentaje: 30 });
    expect(filas?.find((f) => f.causa === 'enfermedad')).toMatchObject({ muertes: 2, porcentaje: 20 });
    expect(grupos[0]?.totalDeMuertes).toBe(3);
  });

  it('sin cabezas el porcentaje es nulo, y lo que no es muerte no cuenta', () => {
    const grupos = armarMortalidad({
      inicial: [],
      movimientos: [muerte('rayo'), { ...muerte('x'), tipo: 'venta' }],
    });

    expect(grupos[0]?.filas[0]).toMatchObject({ muertes: 1, cabezasQueEstuvieron: 0, porcentaje: null });
  });

  it('el pollo que entró en el período y quedó en 18 da lo mismo que la ficha: 210 de 5,088 son 4.13 %', () => {
    const pollo = { especie: 'ave', categoria: 'pollo_de_engorde' } as const;
    const movimiento = (tipo: MovimientoDeCabezas['tipo'], cabezas: number) => ({
      ...muerte('enfermedad', pollo),
      tipo,
      cabezas,
    });
    const movimientos = [movimiento('compra', 5088), movimiento('muerte', 210), movimiento('venta', 4860)];
    const grupos = armarMortalidad({ inicial: [], movimientos });

    expect(grupos[0]?.filas[0]).toMatchObject({ cabezasQueEstuvieron: 5088, porcentaje: 4.13 });
  });

  it('pasar de un lote a otro o de una finca a otra el mismo día no cuenta como cabezas nuevas', () => {
    const cambio = (tipo: MovimientoDeCabezas['tipo'], cabezas: number) => ({ ...muerte('x'), tipo, cabezas });
    const movimientos = [cambio('traslado_sale', 8), cambio('traslado_entra', 8), muerte('rayo', { cabezas: 2 })];
    const grupos = armarMortalidad({ inicial: [corte(10)], movimientos });

    expect(grupos[0]?.filas[0]).toMatchObject({ cabezasQueEstuvieron: 10, porcentaje: 20 });
  });

  it('con entradas grandes no pasa de 100 %', () => {
    const entrada = { ...muerte('x'), tipo: 'traslado_entra' as const, cabezas: 50, fecha: '2026-02-01' };
    const salida = { ...entrada, tipo: 'traslado_sale' as const, cabezas: 45, fecha: '2026-03-01' };
    const grupos = armarMortalidad({ inicial: [], movimientos: [entrada, salida, muerte('rayo', { cabezas: 5 })] });

    expect(grupos[0]?.filas[0]).toMatchObject({ cabezasQueEstuvieron: 50, porcentaje: 10 });
  });
});
