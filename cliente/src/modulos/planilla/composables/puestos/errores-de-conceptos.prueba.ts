import { describe, expect, it } from 'vitest';
import { errorDelConcepto, erroresGeneralesDeConceptos } from './errores-de-conceptos';

describe('errores de los conceptos del puesto', () => {
  const errores = { 'conceptos.1.valor': 'Use hasta 4 decimales.', nombre: 'Falta' };

  it('toma el error de la fila y el campo', () => {
    expect(errorDelConcepto(errores, 1, 'valor')).toBe('Use hasta 4 decimales.');
    expect(errorDelConcepto(errores, 0, 'valor')).toBeUndefined();
    expect(errorDelConcepto(errores, 1, 'cantidad')).toBeUndefined();
  });

  it('sin permiso de montos junta los errores de conceptos para un aviso general', () => {
    expect(erroresGeneralesDeConceptos(errores, false)).toEqual(['Use hasta 4 decimales.']);
    expect(erroresGeneralesDeConceptos(errores, true)).toEqual([]);
  });
});
