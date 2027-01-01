/** PRO-8c: los casos con cifras de `PRODUCCION-VARIOS.md` §12. */
import { describe, expect, it } from 'vitest';
import { aprovechamientoDe, aprovechamientoSeAparta, exigirQueNoSalgaMas } from './aprovechamiento.js';
import { precioSinIva, valorDeReparto } from './precio-de-reparto.js';
import { avisosDelReparto, repartirCostoDelLote, type ProductoPorCostear } from './reparto-del-lote.js';

type Sale = [nombre: string, libras: number, precio: number, clase?: 'principal' | 'subproducto'];

const productos = (salen: Sale[]): ProductoPorCostear[] =>
  salen.map(([nombre, libras, precio, clase = 'principal']) => ({
    ...{ articuloId: nombre, nombre, clase: clase as ProductoPorCostear['clase'] },
    valorDeReparto: Math.round(libras * precio * 100),
  }));

const CANAL: Sale[] = [
  ['lomos', 45, 45],
  ['primera', 115, 34],
  ['segunda', 120, 27],
  ['costilla', 60, 22],
  ['hueso', 85, 4, 'subproducto'],
  ['sebo', 30, 2, 'subproducto'],
];

describe('repartir el costo de un lote de varios productos', () => {
  it('A: la canal de 8,640.00', () => {
    expect(repartirCostoDelLote(864_000, productos(CANAL))).toEqual([
      158_990, 306_988, 254_384, 103_638, 34_000, 6_000,
    ]);
    expect(avisosDelReparto(864_000, productos(CANAL), repartirCostoDelLote(864_000, productos(CANAL)))).toEqual([]);
  });

  it('B: sin el sebo suma lo mismo', () => {
    const costos = repartirCostoDelLote(864_000, productos(CANAL.slice(0, 5)));

    expect(costos).toEqual([160_148, 309_223, 256_236, 104_393, 34_000]);
  });

  it('E, F y G', () => {
    const queso: Sale[] = [
      ['queso', 28.5, 22],
      ['crema', 6.5, 20],
      ['suero', 83, 0.2, 'subproducto'],
    ];
    const cerdo: Sale[] = [
      ['carne', 99, 26],
      ['tocino', 35, 13],
      ['cabeza', 26, 8, 'subproducto'],
    ];

    const alPublico = CANAL.map(([nombre, libras, precio, clase]): Sale => [
      nombre,
      libras,
      precio * 1.12,
      clase ?? 'principal',
    ]);

    expect(repartirCostoDelLote(967_680, productos(alPublico))).toEqual([
      178_069, 343_827, 284_910, 116_074, 38_080, 6_720,
    ]);
    expect(repartirCostoDelLote(38_000, productos(queso))).toEqual([30_099, 6_241, 1_660]);
    expect(repartirCostoDelLote(231_000, productos(cerdo))).toEqual([178_625, 31_575, 20_800]);
  });

  it('H: lo de poco valor vale más que el lote: se reparten el costo, lo principal queda en cero y avisa', () => {
    const lote = productos([...CANAL.slice(0, 1), ['hueso', 85, 4, 'subproducto'], ['sebo', 30, 2, 'subproducto']]);

    const costos = repartirCostoDelLote(1_000, lote);

    expect(costos).toEqual([0, 850, 150]);
    expect(avisosDelReparto(1_000, lote, costos)[0]).toContain('vale más que lo que costó el lote');
  });

  it('avisa del 10 % y de lo que cuesta más de lo que se vende', () => {
    const lote = productos([
      ['queso', 10, 10],
      ['suero', 20, 1, 'subproducto'],
    ]);

    const avisos = avisosDelReparto(20_000, lote, repartirCostoDelLote(20_000, lote));

    expect(avisos).toEqual([
      '«suero» pasa del 10 % de lo obtenido: conviene tratarlo como producto bueno.',
      '«queso»: cuesta más de lo que se vende.',
    ]);
  });

  it('si lo principal no pesa nada, no se guarda', () => {
    expect(() => repartirCostoDelLote(100, productos([['lomo', 1, 0]]))).toThrow('no tiene valor');
  });

  it('el precio con IVA se toma sin él y el peso sale en centavos', () => {
    expect(precioSinIva(15_680_000n, 12)).toBe(14_000_000n);
    expect(precioSinIva(13_000_000n, 12)).toBe(11_607_143n);
    expect(valorDeReparto(350_000n, 13_000_000n)).toBe(45_500n);
  });
});

describe('lo aprovechado', () => {
  const pesos = { entrada: 4_800_000n, salida: 4_550_000n };
  const sobre = (normal: number, puntos: number | null) =>
    aprovechamientoSeAparta(aprovechamientoDe({ pesos, preparada: 1n, delPrincipal: 1n }, normal), {
      puntos,
      porcentaje: 10,
    });

  it('en peso pregunta desde los puntos dados: 0 siempre, nulo nunca', () => {
    expect([sobre(95, 3), sobre(98, 3), sobre(97.8, 3), sobre(94.79, 0), sobre(50, null)]).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(() => exigirQueNoSalgaMas({ entrada: 4_800_000n, salida: 4_920_000n })).toThrow(
      'Salieron 492 libras y solo entraron 480.',
    );
  });

  it('no confunde el redondeo de las conversiones con peso de más', () => {
    // 9 kg en tres de 3 kg: 19.8416 libras de entrada y 19.8417 de salida.
    expect(() => exigirQueNoSalgaMas({ entrada: 198_416n, salida: 198_417n })).not.toThrow();
    expect(() => exigirQueNoSalgaMas({ entrada: 1_000_000n, salida: 1_000_100n })).not.toThrow();
    expect(() => exigirQueNoSalgaMas({ entrada: 1_000_000n, salida: 1_000_101n })).toThrow('Salieron 100.01 libras');
  });

  it('en leche compara los litros por libra con el porcentaje de siempre', () => {
    const litros = aprovechamientoDe({ pesos: null, preparada: 1_000_000n, delPrincipal: 285_000n }, 3.5);

    expect(litros.obtenido).toBeCloseTo(3.51, 2);
    expect(aprovechamientoSeAparta(litros, { puntos: 3, porcentaje: 10 })).toBe(false);
    expect(aprovechamientoSeAparta({ ...litros, obtenido: 4 }, { puntos: 3, porcentaje: 10 })).toBe(true);
  });
});
