import { describe, expect, it } from 'vitest';
import { erroresDeRetiroDeEtiqueta } from './retiro-de-etiqueta';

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
