import { describe, expect, it } from 'vitest';
import type { CorteDeCabezas, MovimientoDeCabezas } from './cabezas-del-hato.js';
import { armarMovimientoDelHato } from './movimiento-del-hato.js';

const corte = (cabezas: number, cambios: Partial<CorteDeCabezas> = {}): CorteDeCabezas => ({
  ...{ localidadId: 'f1', especie: 'bovino', categoria: 'vaca', propiedad: 'propio', cabezas },
  ...cambios,
});

const mov = (tipo: MovimientoDeCabezas['tipo'], cambios: Partial<MovimientoDeCabezas> = {}): MovimientoDeCabezas => ({
  ...{ tipo, fecha: '2026-05-01', localidadId: 'f1', especie: 'bovino', categoria: 'vaca' },
  ...{ propiedad: 'propio', causa: null, cabezas: 1 },
  ...cambios,
});

describe('armarMovimientoDelHato', () => {
  it('el inicial más las entradas menos las salidas da el final y cuadra', () => {
    const grupos = armarMovimientoDelHato({
      inicial: [corte(10)],
      final: [corte(11)],
      movimientos: [
        mov('nacimiento', { cabezas: 3 }),
        mov('compra'),
        mov('venta', { cabezas: 2 }),
        mov('muerte', { causa: 'enfermedad' }),
      ],
    });

    const vaca = grupos[0]?.filas[0];
    expect(vaca).toMatchObject({
      inicial: 10,
      nacimientos: 3,
      compras: 1,
      ventas: 2,
      muertes: 1,
      final: 11,
      cuadra: true,
    });
    expect(grupos[0]?.total).toMatchObject({ inicial: 10, final: 11, cuadra: true });
  });

  it('un movimiento que no se explica deja la fila sin cuadrar', () => {
    const grupos = armarMovimientoDelHato({ inicial: [corte(10)], final: [corte(12)], movimientos: [mov('compra')] });

    expect(grupos[0]?.filas[0]).toMatchObject({ cuadra: false, final: 12 });
    expect(grupos[0]?.total.cuadra).toBe(false);
  });

  it('la reclasificación resta de una categoría y suma a la otra, y el traslado se anula entre todas las fincas', () => {
    const grupos = armarMovimientoDelHato({
      inicial: [corte(2, { categoria: 'novilla' }), corte(1, { localidadId: 'f2' })],
      final: [corte(1, { categoria: 'novilla' }), corte(1), corte(1, { localidadId: 'f2' })],
      movimientos: [
        mov('reclasificacion_sale', { categoria: 'novilla' }),
        mov('reclasificacion_entra'),
        mov('traslado_sale', { localidadId: 'f2' }),
        mov('traslado_entra'),
      ],
    });

    const filas = grupos[0]?.filas ?? [];
    expect(filas.find((f) => f.categoria === 'novilla')).toMatchObject({ reclasificaciones: -1, cuadra: true });
    expect(filas.find((f) => f.categoria === 'vaca')).toMatchObject({
      reclasificaciones: 1,
      traslados: 0,
      cuadra: true,
    });
  });

  it('separa lo propio de lo que está en sociedad y de lo de terceros, en ese orden', () => {
    const grupos = armarMovimientoDelHato({
      inicial: [corte(1, { propiedad: 'de_tercero' }), corte(1), corte(1, { propiedad: 'en_sociedad' })],
      final: [corte(1, { propiedad: 'de_tercero' }), corte(1), corte(1, { propiedad: 'en_sociedad' })],
      movimientos: [],
    });

    expect(grupos.map((g) => g.propiedad)).toEqual(['propio', 'en_sociedad', 'de_tercero']);
  });

  it('agrupa el robo y el extravío en una sola columna', () => {
    const grupos = armarMovimientoDelHato({
      inicial: [corte(5)],
      final: [corte(3)],
      movimientos: [mov('robo'), mov('extravio')],
    });

    expect(grupos[0]?.filas[0]).toMatchObject({ robosYExtravios: 2, cuadra: true });
  });
});
