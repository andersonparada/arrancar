import { describe, expect, it } from 'vitest';
import { liquidarCierre, type RenglonDeCierre } from './liquidacion-del-cierre.js';
import { asignarConTope, repartirEnProporcion } from '../../core/compartido/dominio/reparto-proporcional.js';

const CIEN = 1_000_000;

function renglon(id: string, datos: Partial<RenglonDeCierre> = {}): RenglonDeCierre {
  return {
    renglonId: id,
    cosechaId: `cosecha-${id}`,
    documentoDeInventarioId: `doc-${id}`,
    movimientoId: `mov-${id}`,
    articuloId: `articulo-${id}`,
    articuloNombre: `Artículo ${id}`,
    papel: 'principal',
    cantidadEnDiezmilesimas: CIEN,
    valorDeReferenciaCentavos: 100_000,
    costosDeVentaCentesimas: null,
    costoProvisionalCentavos: 0,
    ...datos,
  };
}

const finalesPorId = (renglones: RenglonDeCierre[], costoRealCentavos: number) =>
  Object.fromEntries(
    liquidarCierre({ costoRealCentavos, perdidasCentavos: 0, renglones }).ajustes.map((a) => [
      a.renglon.renglonId,
      a.costoFinalCentavos,
    ]),
  );

describe('reparto de centavos por mayor residuo (decisión 5 del 2026-12-16)', () => {
  it('(a) el empate lo rompe la llave y no el orden de captura', () => {
    expect(repartirEnProporcion(1, [1, 1], ['b', 'a'])).toEqual([0, 1]);
    expect(repartirEnProporcion(1, [1, 1], ['a', 'b'])).toEqual([1, 0]);
  });

  it('(a) con el mismo residuo gana la base mayor antes que la llave', () => {
    expect(repartirEnProporcion(3, [2, 4, 6], ['a', 'b', 'c'])).toEqual([0, 1, 2]);
    expect(repartirEnProporcion(3, [2, 4, 6], ['c', 'b', 'a'])).toEqual([0, 1, 2]);
  });

  it('(a) la liquidación da lo mismo en cualquier orden de captura', () => {
    const a = renglon('a', { articuloId: 'x', valorDeReferenciaCentavos: 1_000 });
    const b = renglon('b', { articuloId: 'y', valorDeReferenciaCentavos: 1_000 });
    const c = renglon('c', { articuloId: 'z', valorDeReferenciaCentavos: 1_000 });
    const d = renglon('d', { articuloId: 'x', valorDeReferenciaCentavos: 1_000 });
    const base = finalesPorId([a, b, c, d], 1_001);
    for (const orden of [
      [d, c, b, a],
      [b, d, a, c],
      [c, a, d, b],
    ]) {
      expect(finalesPorId(orden, 1_001)).toEqual(base);
    }
    expect(Object.values(base).reduce((suma, valor) => suma + valor, 0)).toBe(1_001);
  });

  it('(b) la rebaja de costo conserva su signo y lo ajustado suma la diferencia', () => {
    const a = renglon('a', { articuloId: 'x', valorDeReferenciaCentavos: 7_000, costoProvisionalCentavos: 900 });
    const b = renglon('b', { articuloId: 'y', valorDeReferenciaCentavos: 3_000, costoProvisionalCentavos: 400 });
    const resultado = liquidarCierre({ costoRealCentavos: 1_001, perdidasCentavos: 0, renglones: [a, b] });
    expect(resultado.ajustes.every((ajuste) => ajuste.ajusteCentavos < 0)).toBe(true);
    expect(resultado.ajustadoCentavos).toBe(-299);
    expect(resultado.ajustes.map((ajuste) => ajuste.costoFinalCentavos)).toEqual([701, 300]);
  });

  it('(c) ningún centavo pasa del tope de su renglón: pasa al siguiente y, si no cabe en ninguno, a deterioro', () => {
    const topado = renglon('a', { articuloId: 'x', valorDeReferenciaCentavos: 100 });
    const libre = renglon('b', { articuloId: 'y', valorDeReferenciaCentavos: 100 });
    expect(finalesPorId([topado, libre], 199)).toEqual({ a: 100, b: 99 });
    const resultado = liquidarCierre({ costoRealCentavos: 201, perdidasCentavos: 0, renglones: [topado, libre] });
    expect(resultado.ajustes.map((ajuste) => ajuste.costoFinalCentavos)).toEqual([100, 100]);
    expect(resultado.deterioroCentavos).toBe(1);
  });

  it('(c) el centavo que no cabe en el renglón con mayor residuo va al siguiente', () => {
    const tope = asignarConTope(1, { pesos: [5, 4], topes: [0, 5], llaves: ['a', 'b'] });
    expect(tope.partes).toEqual([0, 1]);
    expect(tope.sobrante).toBe(0);
  });

  it('(d) los subproductos no reciben centavos', () => {
    const principal = renglon('a', {
      articuloId: 'x',
      valorDeReferenciaCentavos: 100_000,
      costoProvisionalCentavos: 0,
    });
    const subproducto = renglon('s', { papel: 'subproducto', articuloId: 'r', costoProvisionalCentavos: 333 });
    const resultado = liquidarCierre({
      costoRealCentavos: 10_001,
      perdidasCentavos: 0,
      renglones: [principal, subproducto],
    });
    expect(resultado.ajustes.map((ajuste) => ajuste.renglon.renglonId)).toEqual(['a']);
    expect(resultado.ajustes[0]?.costoFinalCentavos).toBe(10_001 - 333);
  });
});
