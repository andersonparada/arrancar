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
});

describe('compensarLineas', () => {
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
});
