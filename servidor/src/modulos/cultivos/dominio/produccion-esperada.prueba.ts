import { describe, expect, it } from 'vitest';
import { ProduccionEsperadaInvalida } from './errores-de-producciones-esperadas.js';
import { validarProduccionesEsperadas } from './produccion-esperada.js';

const coproductos = new Set(['frijol', 'ayote']);

describe('validarProduccionesEsperadas', () => {
  it('acepta coproductos del ciclo con su cantidad', () => {
    const validas = validarProduccionesEsperadas(
      [
        { articuloId: 'frijol', cantidad: '20' },
        { articuloId: 'ayote', cantidad: '3.5' },
      ],
      coproductos,
    );

    expect(validas).toHaveLength(2);
  });

  it.each(['0', '-1', 'abc', '1.23456', ''])('rechaza la cantidad «%s»', (cantidad) => {
    expect(() => validarProduccionesEsperadas([{ articuloId: 'frijol', cantidad }], coproductos)).toThrow(
      ProduccionEsperadaInvalida,
    );
  });

  it('rechaza un artículo que no es coproducto del cultivo (el principal, por ejemplo)', () => {
    expect(() => validarProduccionesEsperadas([{ articuloId: 'maiz', cantidad: '5' }], coproductos)).toThrow(
      ProduccionEsperadaInvalida,
    );
  });

  it('rechaza un coproducto repetido', () => {
    expect(() =>
      validarProduccionesEsperadas(
        [
          { articuloId: 'frijol', cantidad: '5' },
          { articuloId: 'frijol', cantidad: '6' },
        ],
        coproductos,
      ),
    ).toThrow(ProduccionEsperadaInvalida);
  });
});
