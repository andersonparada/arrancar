import { describe, expect, it } from 'vitest';
import { tieneIdentificacion } from './identificacion-del-saldo.js';

describe('la identificación de la ficha del saldo', () => {
  it('basta el NIT o el DPI', () => {
    expect(tieneIdentificacion({ nit: '1234567-9', dpi: null })).toBe(true);
    expect(tieneIdentificacion({ nit: null, dpi: '1234567890101' })).toBe(true);
  });

  it('«CF» o vacío no identifica', () => {
    for (const nit of [null, '', 'CF', 'c.f.', 'C/F']) expect(tieneIdentificacion({ nit, dpi: null })).toBe(false);
  });
});
