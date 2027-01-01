import { describe, expect, it } from 'vitest';
import { PrecioParaRepartirFaltante } from './errores-de-cierres.js';
import { CostoConjuntoNoCuadra } from './errores-de-liquidacion.js';
import { liquidarCierre, type RenglonDeCierre } from './liquidacion-del-cierre.js';
import { repartirEnProporcion } from '../../core/compartido/dominio/reparto-proporcional.js';

const CIEN = 1_000_000;

function renglon(id: string, datos: Partial<RenglonDeCierre>): RenglonDeCierre {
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

  it('no pasa del valor neto realizable: lo que sobra es deterioro', () => {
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

  it('con el costo provisional por encima del valor neto, el costo baja al valor neto (rebaja) y el exceso es deterioro', () => {
    const principal = renglon('a', { valorDeReferenciaCentavos: 10_000, costoProvisionalCentavos: 30_000 });
    const resultado = liquidarCierre({ costoRealCentavos: 30_000, perdidasCentavos: 0, renglones: [principal] });
    expect(resultado.ajustes[0]?.costoFinalCentavos).toBe(10_000);
    expect(resultado.ajustes[0]?.ajusteCentavos).toBe(-20_000);
    expect(resultado.deterioroCentavos).toBe(20_000);
    expect(resultado.ajustadoCentavos + resultado.deterioroCentavos).toBe(resultado.diferenciaCentavos);
  });

  it('lo que topa un renglón pasa a los que aún tienen lugar', () => {
    const chico = renglon('a', { valorDeReferenciaCentavos: 10_000 });
    const grande = renglon('b', { valorDeReferenciaCentavos: 90_000 });
    const resultado = liquidarCierre({ costoRealCentavos: 50_000, perdidasCentavos: 0, renglones: [chico, grande] });
    expect(resultado.ajustes.map((a) => a.costoFinalCentavos)).toEqual([5_000, 45_000]);
    const topado = liquidarCierre({ costoRealCentavos: 150_000, perdidasCentavos: 0, renglones: [chico, grande] });
    expect(topado.ajustes.map((a) => a.costoFinalCentavos)).toEqual([10_000, 90_000]);
    expect(topado.deterioroCentavos).toBe(50_000);
  });

  it('sin nada que repartir entre, la diferencia positiva queda como deterioro y no hay ajustes', () => {
    const subproducto = renglon('s', { papel: 'subproducto', costoProvisionalCentavos: 1_000 });
    const resultado = liquidarCierre({ costoRealCentavos: 5_000, perdidasCentavos: 0, renglones: [subproducto] });
    expect(resultado.ajustes).toEqual([]);
    expect(resultado.deterioroCentavos).toBe(4_000);
  });

  it('un ciclo sin cosechas con pérdidas manda su saldo después de las pérdidas a deterioro', () => {
    const resultado = liquidarCierre({ costoRealCentavos: 80_000, perdidasCentavos: 30_000, renglones: [] });
    expect(resultado.diferenciaCentavos).toBe(50_000);
    expect(resultado.deterioroCentavos).toBe(50_000);
  });
});

describe('liquidarCierre: un solo artículo sin precio en varios cortes', () => {
  it('reparte por cantidad: todos los cortes quedan con el mismo costo unitario aunque entraron con costos distintos', () => {
    const cortes = [
      renglon('a', { articuloId: 'tabaco', cantidadEnDiezmilesimas: 1 * CIEN, costoProvisionalCentavos: 30_000 }),
      renglon('b', { articuloId: 'tabaco', cantidadEnDiezmilesimas: 2 * CIEN, costoProvisionalCentavos: 10_000 }),
      renglon('c', { articuloId: 'tabaco', cantidadEnDiezmilesimas: 3 * CIEN, costoProvisionalCentavos: 5_000 }),
    ].map((corte) => ({ ...corte, valorDeReferenciaCentavos: null }));
    const resultado = liquidarCierre({ costoRealCentavos: 60_000, perdidasCentavos: 0, renglones: cortes });
    expect(resultado.ajustes.map((a) => a.costoFinalCentavos)).toEqual([10_000, 20_000, 30_000]);
    expect(resultado.deterioroCentavos).toBe(0);
    expect(resultado.preciosUsados).toEqual([]);
  });
});

describe('liquidarCierre: dos niveles', () => {
  const cortesDelPrincipal = () => [
    renglon('a1', { articuloId: 'a', valorDeReferenciaCentavos: 10_000 }),
    renglon('a2', { articuloId: 'a', valorDeReferenciaCentavos: 30_000 }),
  ];

  it('reparte entre artículos por valor y dentro de cada artículo por cantidad, aunque los cortes tengan precios distintos', () => {
    const coproducto = renglon('b', { articuloId: 'b', papel: 'coproducto', valorDeReferenciaCentavos: 20_000 });
    const resultado = liquidarCierre({
      costoRealCentavos: 30_000,
      perdidasCentavos: 0,
      renglones: [...cortesDelPrincipal(), coproducto],
    });
    expect(resultado.ajustes.map((a) => a.costoFinalCentavos)).toEqual([10_000, 10_000, 10_000]);
  });

  describe('con un artículo sin precio entre varios', () => {
    const sinPrecio = () =>
      renglon('b', { articuloId: 'b', articuloNombre: 'Frijol', papel: 'coproducto', valorDeReferenciaCentavos: null });
    const entrada = () => ({
      costoRealCentavos: 30_000,
      perdidasCentavos: 0,
      renglones: [...cortesDelPrincipal(), sinPrecio()],
    });

    it('toma el precio en finca anotado', () => {
      const precios = { anotados: new Map([['b', 2_000_000]]), catalogo: new Map([['b', 9_000_000]]) };
      const resultado = liquidarCierre({ ...entrada(), precios });
      expect(resultado.ajustes.map((a) => a.costoFinalCentavos)).toEqual([10_000, 10_000, 10_000]);
      expect(resultado.preciosUsados).toEqual([
        { articuloId: 'b', articuloNombre: 'Frijol', origen: 'anotado', precioEnMillonesimas: 2_000_000 },
      ]);
    });

    it('si no lo anotó, toma el del catálogo y lo informa', () => {
      const precios = { anotados: new Map<string, number>(), catalogo: new Map([['b', 2_000_000]]) };
      const resultado = liquidarCierre({ ...entrada(), precios });
      expect(resultado.preciosUsados[0]).toMatchObject({ articuloId: 'b', origen: 'catalogo' });
    });

    it('sin precio anotado ni de catálogo rechaza el cierre', () => {
      expect(() => liquidarCierre(entrada())).toThrow(PrecioParaRepartirFaltante);
      expect(() => liquidarCierre(entrada())).toThrow(
        'Anote el precio de referencia de Frijol para repartir el costo.',
      );
    });
  });
});

describe('el costo conjunto negativo', () => {
  it('se rechaza en vez de recortarse a cero (NIIF para las Pymes 13.10)', () => {
    const principal = renglon('a', { costoProvisionalCentavos: 0 });
    const subproducto = renglon('s', { papel: 'subproducto', costoProvisionalCentavos: 60_000 });

    const liquidar = () =>
      liquidarCierre({ costoRealCentavos: 50_000, perdidasCentavos: 0, renglones: [principal, subproducto] });

    expect(liquidar).toThrow(CostoConjuntoNoCuadra);
    expect(liquidar).toThrow(
      'El costo de los subproductos o lo anulado pasa del costo del ciclo; revíselo antes de cerrar.',
    );
  });

  it('lo ajustado más el deterioro es el saldo cuando el conjunto da cero o más', () => {
    const principal = renglon('a', { costoProvisionalCentavos: 10_000 });

    const resultado = liquidarCierre({ costoRealCentavos: 30_000, perdidasCentavos: 0, renglones: [principal] });

    expect(resultado.ajustadoCentavos + resultado.deterioroCentavos).toBe(resultado.diferenciaCentavos);
  });
});
