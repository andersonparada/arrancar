import { describe, expect, it } from 'vitest';
import { retiroAlAnular } from './textos-de-anulacion';

describe('anular una aplicación', () => {
  it('la de un lote avisa que no quita el retiro que se llevaron las cabezas pasadas', () => {
    expect(retiroAlAnular({ animalId: null })).toContain('allá conservan el retiro: anule ese paso');
  });

  it('la de un animal no habla de otros lotes', () => {
    expect(retiroAlAnular({ animalId: 'vaca-1' })).toBe('Su retiro deja de contar.');
  });
});
