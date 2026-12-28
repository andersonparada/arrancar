import { describe, expect, it } from 'vitest';
import {
  errorDeRetiroDeHuevos,
  erroresDeRetiroDeEtiqueta,
  pideRetiroDeHuevos,
  sinRetiroEnLaEtiqueta,
} from './retiro-de-etiqueta';

const vacio = { diasDeRetiroDeLeche: '', diasDeRetiroDeCarne: '' };

describe('retiro de la etiqueta', () => {
  it('en bovinos no se pide', () => {
    expect(erroresDeRetiroDeEtiqueta(vacio, 'bovino')).toEqual({});
  });

  it('en ovejas y cabras se piden carne y leche; en caballos, carne', () => {
    expect(Object.keys(erroresDeRetiroDeEtiqueta(vacio, 'ovino'))).toHaveLength(2);
    expect(Object.keys(erroresDeRetiroDeEtiqueta(vacio, 'equino'))).toEqual(['diasDeRetiroDeCarne']);
    expect(erroresDeRetiroDeEtiqueta({ diasDeRetiroDeLeche: '0', diasDeRetiroDeCarne: '10' }, 'caprino')).toEqual({});
  });
});

describe('retiro de huevos', () => {
  it('se pregunta a las aves que ponen o van a poner, y a ninguna otra especie', () => {
    expect(pideRetiroDeHuevos('ave', ['pollita'])).toBe(true);
    expect(pideRetiroDeHuevos('ave', ['pollo_de_engorde', 'gallo'])).toBe(false);
    expect(pideRetiroDeHuevos('ave', [])).toBe(true);
    expect(pideRetiroDeHuevos('porcino', ['cerda'])).toBe(false);
  });

  it('nunca se propone 0: se pide, o se escribe de un toque en lo que se ve', () => {
    expect(errorDeRetiroDeHuevos('')).toHaveProperty('diasDeRetiroDeHuevos');
    expect(errorDeRetiroDeHuevos('0')).toEqual({});
    expect(sinRetiroEnLaEtiqueta({ ...vacio, diasDeRetiroDeHuevos: '' }, true)).toEqual({
      diasDeRetiroDeLeche: '',
      diasDeRetiroDeCarne: '0',
      diasDeRetiroDeHuevos: '0',
    });
  });
});
