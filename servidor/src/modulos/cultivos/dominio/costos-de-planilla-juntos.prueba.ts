import { describe, expect, it } from 'vitest';
import { juntarLaPlanilla } from './costos-de-planilla-juntos.js';

const fila = {
  origen: 'planilla',
  origenId: 'a',
  rubroId: 'mano-de-obra',
  esReversa: false,
  parcelaId: 'l1',
  fechaDelHecho: '2026-05-11',
  monto: '100.10',
};
const planillas = new Map([
  ['a', 'p'],
  ['b', 'p'],
]);

describe('la mano de obra de una planilla en el costo de la siembra', () => {
  it('va en una fila por rubro, sin el monto de cada labor', () => {
    const otra = { ...fila, origenId: 'b', parcelaId: 'l2', fechaDelHecho: '2026-05-12', monto: '0.20' };

    expect(juntarLaPlanilla([fila, otra], planillas)).toEqual([
      { ...fila, origenId: 'p', parcelaId: null, fechaDelHecho: '2026-05-12', monto: '100.30' },
    ]);
  });

  it('no junta la reversa con el cargo ni las filas de otros orígenes', () => {
    const reversa = { ...fila, esReversa: true, monto: '-100.10' };
    const jornales = { ...fila, origen: 'jornales' };

    expect(juntarLaPlanilla([jornales, jornales, fila, reversa], planillas)).toHaveLength(4);
  });
});
