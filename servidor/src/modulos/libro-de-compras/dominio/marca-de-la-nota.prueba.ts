import { describe, expect, it } from 'vitest';
import { marcaQueProponeLaFactura } from './marca-de-la-nota.js';

const linea = (conceptoId: string, esActivoFijo: boolean) => ({ conceptoId, esActivoFijo });

describe('la marca que la nota de crédito toma de su factura', () => {
  it('mira las líneas del mismo concepto', () => {
    expect(marcaQueProponeLaFactura([linea('a', true), linea('b', false)], 'a')).toBe(true);
    expect(marcaQueProponeLaFactura([linea('a', true), linea('a', false)], 'a')).toBeNull();
  });

  it('sin ese concepto mira todas las líneas', () => {
    expect(marcaQueProponeLaFactura([linea('a', true), linea('b', true)], 'c')).toBe(true);
    expect(marcaQueProponeLaFactura([linea('a', true), linea('b', false)], 'c')).toBeNull();
  });

  it('sin factura en el libro no propone nada', () => {
    expect(marcaQueProponeLaFactura([], 'a')).toBeNull();
  });
});
