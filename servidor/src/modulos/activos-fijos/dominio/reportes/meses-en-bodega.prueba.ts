import { describe, expect, it } from 'vitest';
import { mesesEnBodega, pasaDelAviso } from './meses-en-bodega.js';

describe('meses en bodega', () => {
  it('cuenta meses de calendario, sin importar el día', () => {
    expect(mesesEnBodega('2026-01-31', '2026-02-01')).toBe(1);
    expect(mesesEnBodega('2026-03-10', '2026-03-28')).toBe(0);
    expect(mesesEnBodega('2025-06-15', '2026-06-01')).toBe(12);
  });

  it('una fecha futura no da meses negativos', () => {
    expect(mesesEnBodega('2027-01-01', '2026-06-01')).toBe(0);
  });

  it('pasa del aviso solo cuando lo supera', () => {
    expect(pasaDelAviso(6, 6)).toBe(false);
    expect(pasaDelAviso(7, 6)).toBe(true);
  });
});
