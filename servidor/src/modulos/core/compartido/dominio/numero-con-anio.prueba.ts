import { describe, expect, it } from 'vitest';
import { anioConNumero, numeroConAnio } from './numero-con-anio.js';

describe('los números con su año (3O5)', () => {
  it('llevan el año cuando lo tienen', () => {
    expect([numeroConAnio(8, 2026), anioConNumero(2026, 4), numeroConAnio(8, 2026, '/')]).toEqual([
      '8-2026',
      '2026-4',
      '8/2026',
    ]);
  });

  it('sin año no escriben el cero', () => {
    expect([numeroConAnio(8, 0), anioConNumero(0, 4), numeroConAnio('0007', null, '/')]).toEqual(['8', '4', '0007']);
  });
});
