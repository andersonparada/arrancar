import { describe, expect, it } from 'vitest';
import { motivoDeDescarteValido } from './descarte.js';
import { CostoInvalido } from './errores-de-costo.js';

describe('el motivo de un descarte', () => {
  it('se recorta y es obligatorio', () => {
    expect(motivoDeDescarteValido('  Era gasto ')).toBe('Era gasto');
    expect(() => motivoDeDescarteValido('   ')).toThrow(CostoInvalido);
  });
});
