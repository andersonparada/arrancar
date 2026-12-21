import { describe, expect, it } from 'vitest';
import { PrecioDeReferenciaFaltante } from './errores-de-cosechas.js';
import { repartirCostoConjunto, valorNetoEnCentavos, type ProductoParaRepartir } from './reparto-conjunto.js';

const producto = (cambios: Partial<ProductoParaRepartir>): ProductoParaRepartir => ({
  papel: 'principal',
  cantidad: 100_000n,
  precioMicro: null,
  costosDeVentaCentesimas: 0,
  ...cambios,
});

describe('repartirCostoConjunto', () => {
  it('un solo principal se lleva todo el costo, con o sin precio', () => {
    expect(repartirCostoConjunto([producto({})], 32_000).costosCentavos).toEqual([32_000]);
  });

  it('la milpa reparte el costo entre maíz y frijol por su valor de referencia relativo', () => {
    const maiz = producto({ cantidad: 100_000n, precioMicro: 200_000_000n });
    const frijol = producto({ papel: 'coproducto', cantidad: 20_000n, precioMicro: 600_000_000n });

    const reparto = repartirCostoConjunto([maiz, frijol], 32_000);

    expect(reparto.costosCentavos).toEqual([20_000, 12_000]);
    expect(reparto.subproductosCentavos).toBe(0);
  });

  it('el subproducto entra a su valor neto de venta y rebaja el costo del principal', () => {
    const cafe = producto({ cantidad: 100_000n, precioMicro: 1_000_000_000n });
    const broza = producto({
      papel: 'subproducto',
      cantidad: 50_000n,
      precioMicro: 20_000_000n,
      costosDeVentaCentesimas: 1000,
    });

    const reparto = repartirCostoConjunto([cafe, broza], 100_000);

    expect(reparto.costosCentavos).toEqual([91_000, 9_000]);
    expect(reparto.subproductosCentavos).toBe(9_000);
    expect(reparto.subproductoRecortado).toBe(false);
  });

  it('los subproductos nunca pasan del costo que salió del ciclo', () => {
    const cafe = producto({});
    const broza = producto({ papel: 'subproducto', cantidad: 50_000n, precioMicro: 20_000_000n });

    const reparto = repartirCostoConjunto([cafe, broza], 5_000);

    expect(reparto.costosCentavos).toEqual([0, 5_000]);
    expect(reparto.subproductoRecortado).toBe(true);
  });

  it('un subproducto que llega solo entra a su valor neto con tope en el saldo y avisa si lo recorta', () => {
    const rastrojo = producto({ papel: 'subproducto', cantidad: 50_000n, precioMicro: 20_000_000n });

    expect(repartirCostoConjunto([rastrojo], 50_000).costosCentavos).toEqual([10_000]);
    const recortado = repartirCostoConjunto([rastrojo], 4_000);
    expect(recortado.costosCentavos).toEqual([4_000]);
    expect(recortado.subproductoRecortado).toBe(true);
  });

  it('un coproducto nunca pasa de su valor neto realizable: lo que sobra va al principal, o se queda en el saldo', () => {
    const maiz = producto({ cantidad: 100_000n, precioMicro: 10_000_000n });
    const frijol = producto({
      papel: 'coproducto',
      cantidad: 100_000n,
      precioMicro: 10_000_000n,
      costosDeVentaCentesimas: 2000,
    });

    expect(repartirCostoConjunto([frijol], 100_000).costosCentavos).toEqual([8_000]);
    expect(repartirCostoConjunto([maiz, frijol], 100_000).costosCentavos).toEqual([10_000, 8_000]);
  });

  it('ni el principal ni el coproducto pasan de su valor neto: lo que nadie absorbe se queda en el saldo del ciclo', () => {
    const maiz = producto({ cantidad: 100_000n, precioMicro: 10_000_000n, costosDeVentaCentesimas: 1000 });
    const frijol = producto({ papel: 'coproducto', cantidad: 50_000n, precioMicro: 20_000_000n });

    const reparto = repartirCostoConjunto([maiz, frijol], 100_000);

    expect(reparto.costosCentavos).toEqual([9_000, 10_000]);
    expect(reparto.sinAbsorberCentavos).toBe(81_000);
  });

  it('lo que topa a un coproducto pasa al principal mientras este tenga lugar en su valor neto', () => {
    const maiz = producto({ cantidad: 500_000n, precioMicro: 10_000_000n });
    const frijol = producto({
      papel: 'coproducto',
      cantidad: 500_000n,
      precioMicro: 10_000_000n,
      costosDeVentaCentesimas: 8000,
    });

    const reparto = repartirCostoConjunto([maiz, frijol], 60_000);

    expect(reparto.costosCentavos).toEqual([50_000, 10_000]);
    expect(reparto.sinAbsorberCentavos).toBe(0);
  });

  it('un principal sin precio de referencia no tiene tope', () => {
    expect(repartirCostoConjunto([producto({})], 100_000)).toMatchObject({
      costosCentavos: [100_000],
      sinAbsorberCentavos: 0,
    });
  });

  it('el último de los repartidos se lleva el redondeo, así que la suma siempre es el total', () => {
    const iguales = [1, 2, 3].map(() => producto({ papel: 'coproducto', cantidad: 10_000n, precioMicro: 1_000_000n }));

    const { costosCentavos } = repartirCostoConjunto(iguales, 100);

    expect(costosCentavos).toEqual([33, 33, 34]);
  });

  it('varios productos sin precio no se pueden repartir', () => {
    const sinPrecio = [producto({}), producto({ papel: 'coproducto', precioMicro: 1_000_000n })];

    expect(() => repartirCostoConjunto(sinPrecio, 1000)).toThrow(PrecioDeReferenciaFaltante);
  });
});

describe('valorNetoEnCentavos', () => {
  it('es cantidad por precio menos los costos de venta', () => {
    const valor = valorNetoEnCentavos({ cantidad: 50_000n, precioMicro: 20_000_000n, costosDeVentaCentesimas: 1000 });

    expect(valor).toBe(9_000n);
  });
});
