import { describe, expect, it } from 'vitest';
import { liquidarCierre, repartirEnProporcion, type RenglonDeCierre } from './liquidacion-del-cierre.js';

function renglon(id: string, datos: Partial<RenglonDeCierre>): RenglonDeCierre {
  return {
    renglonId: id,
    cosechaId: `cosecha-${id}`,
    documentoDeInventarioId: `doc-${id}`,
    movimientoId: `mov-${id}`,
    papel: 'principal',
    valorDeReferenciaCentavos: 100_000,
    costosDeVentaCentesimas: null,
    costoProvisionalCentavos: 0,
    ...datos,
  };
}

describe('repartirEnProporcion', () => {
  it('reparte todo el total y da el resto a los mayores residuos', () => {
    expect(repartirEnProporcion(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(repartirEnProporcion(10, [3, 1])).toEqual([8, 2]);
  });

  it('con pesos en cero no reparte nada', () => {
    expect(repartirEnProporcion(50, [0, 0])).toEqual([0, 0]);
  });
});

describe('liquidarCierre', () => {
  it('reparte el costo conjunto por valor de referencia y no por el costo provisional', () => {
    const principal = renglon('a', { valorDeReferenciaCentavos: 75_000, costoProvisionalCentavos: 50_000 });
    const coproducto = renglon('b', {
      papel: 'coproducto',
      valorDeReferenciaCentavos: 25_000,
      costoProvisionalCentavos: 50_000,
    });
    const resultado = liquidarCierre({
      costoRealCentavos: 100_000,
      perdidasCentavos: 0,
      renglones: [principal, coproducto],
    });
    expect(resultado.diferenciaCentavos).toBe(0);
    expect(resultado.ajustes.map((a) => a.costoFinalCentavos)).toEqual([75_000, 25_000]);
    expect(resultado.ajustes.map((a) => a.ajusteCentavos)).toEqual([25_000, -25_000]);
    expect(resultado.ajustadoCentavos).toBe(0);
    expect(resultado.deterioroCentavos).toBe(0);
  });

  it('resta las pérdidas y el costo del subproducto, que no se toca', () => {
    const principal = renglon('a', { costoProvisionalCentavos: 40_000 });
    const subproducto = renglon('s', {
      papel: 'subproducto',
      valorDeReferenciaCentavos: 5_000,
      costoProvisionalCentavos: 5_000,
    });
    const resultado = liquidarCierre({
      costoRealCentavos: 100_000,
      perdidasCentavos: 10_000,
      renglones: [principal, subproducto],
    });
    expect(resultado.costoConjuntoCentavos).toBe(85_000);
    expect(resultado.ajustes).toHaveLength(1);
    expect(resultado.ajustes[0]?.ajusteCentavos).toBe(45_000);
    expect(resultado.diferenciaCentavos).toBe(45_000);
    expect(resultado.ajustadoCentavos).toBe(resultado.diferenciaCentavos);
  });

  it('no pasa del valor neto realizable: lo que sobra es deterioro posible', () => {
    const principal = renglon('a', {
      valorDeReferenciaCentavos: 60_000,
      costosDeVentaCentesimas: 1000,
      costoProvisionalCentavos: 30_000,
    });
    const resultado = liquidarCierre({ costoRealCentavos: 100_000, perdidasCentavos: 0, renglones: [principal] });
    expect(resultado.ajustes[0]?.costoFinalCentavos).toBe(54_000);
    expect(resultado.ajustadoCentavos).toBe(24_000);
    expect(resultado.deterioroCentavos).toBe(46_000);
    expect(resultado.diferenciaCentavos).toBe(70_000);
  });

  it('lo que topa un renglón pasa a los que aún tienen lugar', () => {
    const chico = renglon('a', { valorDeReferenciaCentavos: 10_000, costoProvisionalCentavos: 0 });
    const grande = renglon('b', { valorDeReferenciaCentavos: 90_000, costoProvisionalCentavos: 0 });
    const resultado = liquidarCierre({ costoRealCentavos: 50_000, perdidasCentavos: 0, renglones: [chico, grande] });
    expect(resultado.ajustes.map((a) => a.costoFinalCentavos)).toEqual([5_000, 45_000]);
    const topado = liquidarCierre({ costoRealCentavos: 150_000, perdidasCentavos: 0, renglones: [chico, grande] });
    expect(topado.ajustes.map((a) => a.costoFinalCentavos)).toEqual([10_000, 90_000]);
    expect(topado.deterioroCentavos).toBe(50_000);
  });

  it('sin precio en algún renglón reparte por el costo con que entraron', () => {
    const a = renglon('a', { valorDeReferenciaCentavos: null, costoProvisionalCentavos: 30_000 });
    const b = renglon('b', { papel: 'coproducto', valorDeReferenciaCentavos: null, costoProvisionalCentavos: 10_000 });
    const resultado = liquidarCierre({ costoRealCentavos: 80_000, perdidasCentavos: 0, renglones: [a, b] });
    expect(resultado.ajustes.map((x) => x.costoFinalCentavos)).toEqual([60_000, 20_000]);
  });

  it('sin nada que repartir entre, la diferencia positiva queda como deterioro y no hay ajustes', () => {
    const subproducto = renglon('s', { papel: 'subproducto', costoProvisionalCentavos: 1_000 });
    const resultado = liquidarCierre({ costoRealCentavos: 5_000, perdidasCentavos: 0, renglones: [subproducto] });
    expect(resultado.ajustes).toEqual([]);
    expect(resultado.deterioroCentavos).toBe(4_000);
  });
});
