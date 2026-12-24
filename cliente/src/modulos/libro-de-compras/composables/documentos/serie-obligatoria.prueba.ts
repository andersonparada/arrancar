import { describe, expect, it } from 'vitest';
import { serieObligatoria } from './edicion-de-documento';

describe('cuándo la serie lleva asterisco (2O13)', () => {
  it('en lo que va en el libro y en la factura especial', () => {
    expect(serieObligatoria({ muestraEnReportesSat: true }, false)).toBe(true);
    expect(serieObligatoria({ muestraEnReportesSat: false }, true)).toBe(true);
    expect(serieObligatoria({ muestraEnReportesSat: false }, false)).toBe(false);
  });
});
