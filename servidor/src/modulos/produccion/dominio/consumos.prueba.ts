import { describe, expect, it } from 'vitest';
import {
  ingredientesSinExplicar,
  juntarPorLote,
  rendimientoSeAparta,
  revisarConsumos,
  type Consumo,
  type IngredienteEsperado,
} from './consumos.js';
import { revisarLoGastado, revisarTanda } from './orden.js';

const consumo = (cambios: Partial<Consumo> = {}): Consumo => ({
  ...{ renglonId: 'r', articuloId: 'fresa', unidadId: 'lb', loteId: null },
  ...{ esperada: 0n, usada: 750_000n, perdida: 0n, causa: null, nota: null, diferenciaConfirmada: false },
  ...cambios,
});

const FRESA: IngredienteEsperado = {
  renglonId: 'r',
  nombre: 'Fresa',
  esperadas: new Map([
    ['fresa', 750_000n],
    ['mora', 500_000n],
  ]),
};

const tanda = { preparada: 1_000_000n, producida: 980_000n, danada: 0n, causaDelDanado: null };

describe('qué pasó', () => {
  it('pregunta solo desde el porcentaje, y nunca sin porcentaje', () => {
    const poco = [consumo({ usada: 800_000n })];
    const mucho = [consumo({ usada: 900_000n })];

    expect(ingredientesSinExplicar([FRESA], poco, 10)).toEqual([]);
    expect(ingredientesSinExplicar([FRESA], mucho, 10)).toEqual([{ renglonId: 'r', nombre: 'Fresa' }]);
    expect(ingredientesSinExplicar([FRESA], poco, 0)).toHaveLength(1);
    expect(ingredientesSinExplicar([FRESA], mucho, null)).toEqual([]);
  });

  it('cada sustituto cubre su parte, y lo omitido es una diferencia', () => {
    const mitades = [consumo({ usada: 375_000n }), consumo({ articuloId: 'mora', usada: 250_000n })];

    expect(ingredientesSinExplicar([FRESA], mitades, 1)).toEqual([]);
    expect(ingredientesSinExplicar([FRESA], [], 10)).toHaveLength(1);
    expect(ingredientesSinExplicar([FRESA], [consumo({ usada: 0n, diferenciaConfirmada: true })], 10)).toEqual([]);
    expect(rendimientoSeAparta(800_000n, 1_000_000n, 10)).toBe(true);
    expect(rendimientoSeAparta(980_000n, 1_000_000n, 10)).toBe(false);
  });

  it('lo perdido pide causa y lo agregado, nota', () => {
    expect(() => revisarConsumos([consumo({ perdida: 1n })])).toThrow('Diga por qué se perdió');
    expect(() => revisarConsumos([consumo({ renglonId: null })])).toThrow('no está en la receta');
  });
});

describe('lo del lote', () => {
  it('junta lo del mismo artículo y lote y descarta lo vacío', () => {
    const juntos = juntarPorLote([
      consumo({ usada: 1n }),
      consumo({ usada: 0n, perdida: 2n, causa: 'caso_fortuito' }),
      consumo({ articuloId: 'mora', usada: 0n }),
    ]);

    expect(juntos).toMatchObject([{ usada: 1n, perdida: 2n, causa: 'caso_fortuito' }]);
  });

  it('el producto dañado pide causa; si se perdió todo, nada va al costo', () => {
    expect(() => revisarTanda({ ...tanda, danada: 1n })).toThrow('por qué se dañó');
    expect(() => revisarTanda({ ...tanda, preparada: 0n })).toThrow('para cuántos');
    expect(() => revisarLoGastado({ ...tanda, producida: 0n }, [consumo()])).toThrow('se anotan como perdidos');
    expect(() => revisarLoGastado(tanda, [consumo({ usada: 0n, perdida: 1n })])).toThrow('lo que se usó');
    expect(() => revisarLoGastado(tanda, [])).toThrow('lo que se usó');
  });
});
