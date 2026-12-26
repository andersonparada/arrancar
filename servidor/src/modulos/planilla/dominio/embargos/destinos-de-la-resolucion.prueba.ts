import { describe, expect, it } from 'vitest';
import { destinosDeLaResolucion } from './destinos-de-la-resolucion.js';

const resolucion = {
  tipo: 'reparto' as const,
  destinoDeLoRetenido: null,
  descuentoId: 'a',
  anulada: false,
  favoreceAEsta: false,
  otrasOrdenes: [{ descuentoId: 'b', favorecida: true }],
};

describe('destinos de una resolución', () => {
  it('son las favorecidas frente a la que no lo es, desde cualquiera de las fichas', () => {
    expect(destinosDeLaResolucion(resolucion, 'a')).toEqual(['b']);
    const enLaFichaDeB = {
      ...resolucion,
      descuentoId: 'b',
      favoreceAEsta: true,
      otrasOrdenes: [{ descuentoId: 'a', favorecida: false }],
    };
    expect(destinosDeLaResolucion(enLaFichaDeB, 'a')).toEqual(['b']);
  });

  it('no hay si la orden es la favorecida o no la nombra', () => {
    expect(destinosDeLaResolucion(resolucion, 'b')).toEqual([]);
    expect(destinosDeLaResolucion(resolucion, 'c')).toEqual([]);
  });

  it('no hay si está anulada, no deja pagar o manda devolver', () => {
    expect(destinosDeLaResolucion({ ...resolucion, anulada: true }, 'a')).toEqual([]);
    expect(destinosDeLaResolucion({ ...resolucion, tipo: 'no_pagar' }, 'a')).toEqual([]);
    const devolver = { ...resolucion, destinoDeLoRetenido: 'devolver_al_trabajador' as const };
    expect(destinosDeLaResolucion(devolver, 'a')).toEqual([]);
  });
});
