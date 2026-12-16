import { describe, expect, it } from 'vitest';
import { guiaTrasCierreActiva } from './guia-tras-cierre';

describe('guía del subproducto tras el cierre', () => {
  it('se muestra cuando la empresa rechaza el subproducto con el ciclo cerrado', () => {
    expect(guiaTrasCierreActiva('rechazar')).toBe(true);
  });

  it('no se muestra cuando el servidor lo acepta', () => {
    expect(guiaTrasCierreActiva('costo_cero')).toBe(false);
    expect(guiaTrasCierreActiva('otros_ingresos')).toBe(false);
  });
});
