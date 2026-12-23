import { describe, expect, it } from 'vitest';
import { cantidadDePaginas, rangoMostrado } from './paginacion';

describe('paginación', () => {
  it('dice qué filas se ven', () => {
    expect(rangoMostrado(1, 50, 51)).toBe('1 a 50 de 51');
    expect(rangoMostrado(2, 50, 51)).toBe('51 a 51 de 51');
    expect(rangoMostrado(1, 50, 0)).toBe('0 de 0');
  });

  it('cuenta las páginas, siempre al menos una', () => {
    expect(cantidadDePaginas(0, 50)).toBe(1);
    expect(cantidadDePaginas(50, 50)).toBe(1);
    expect(cantidadDePaginas(51, 50)).toBe(2);
  });
});
