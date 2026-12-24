import { describe, expect, it } from 'vitest';
import type { LineaSinNumerar } from '../partida-automatica.js';
import { compensarLineas } from './compensar-lineas.js';

const linea = (cuentaId: string, debe: number, haber: number): LineaSinNumerar => ({
  cuentaId,
  debe,
  haber,
  descripcion: null,
  terceroId: null,
  localidadId: null,
  departamentoId: null,
  cuentaBancariaId: null,
  activoId: null,
  documentoId: null,
  rol: null,
  llave: null,
});

describe('compensarLineas', () => {
  it('entre dos conceptos de la misma cuenta no queda partida; la línea neta conserva el del lado que queda', () => {
    const concepto = (llave: string, debe: number, haber: number) =>
      ({ ...linea('gasto', debe, haber), rol: 'gasto_por_concepto', llave }) as const;

    expect(compensarLineas([concepto('uno', 0, 500), concepto('dos', 500, 0)])).toEqual([]);
    expect(compensarLineas([concepto('uno', 0, 500), concepto('dos', 200, 0)])).toMatchObject([
      { haber: 300, llave: 'uno' },
    ]);
  });

  it('dos conceptos que van a la misma cuenta no dejan nada', () => {
    expect(compensarLineas([linea('gasto', 0, 500), linea('gasto', 500, 0)])).toEqual([]);
  });

  it('deja solo lo que cambia de cuenta', () => {
    const resultado = compensarLineas([linea('a', 0, 500), linea('b', 300, 0), linea('a', 200, 0), linea('c', 0, 0)]);

    expect(resultado).toMatchObject([
      { cuentaId: 'a', haber: 300, debe: 0 },
      { cuentaId: 'b', debe: 300, haber: 0 },
    ]);
  });

  it.each(['localidadId', 'departamentoId'] as const)(
    'entre dos %s de la misma cuenta no compensa: la reclasificación deja sus dos líneas',
    (centro) => {
      const resultado = compensarLineas([
        { ...linea('gasto', 0, 60_000), [centro]: 'uno' },
        { ...linea('gasto', 60_000, 0), [centro]: 'dos' },
      ]);

      expect(resultado).toMatchObject([
        { [centro]: 'uno', debe: 0, haber: 60_000 },
        { [centro]: 'dos', debe: 60_000, haber: 0 },
      ]);
    },
  );

  it('compensa dentro de cada centro de costo', () => {
    const resultado = compensarLineas([
      { ...linea('gasto', 60_000, 0), localidadId: 'uno' },
      { ...linea('gasto', 0, 60_000), localidadId: 'uno' },
      { ...linea('gasto', 40_000, 0), localidadId: 'dos' },
    ]);

    expect(resultado).toMatchObject([{ localidadId: 'dos', debe: 40_000, haber: 0 }]);
  });
});
