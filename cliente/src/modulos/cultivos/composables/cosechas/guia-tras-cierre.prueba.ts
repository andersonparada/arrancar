import { describe, expect, it } from 'vitest';
import { guiaTrasCierreActiva, nombrarSubproductos } from './guia-tras-cierre';

describe('guía del subproducto tras el cierre', () => {
  it('se muestra cuando la empresa rechaza el subproducto con el ciclo cerrado', () => {
    expect(guiaTrasCierreActiva('rechazar')).toBe(true);
  });

  it('no se muestra cuando el servidor lo acepta', () => {
    expect(guiaTrasCierreActiva('costo_cero')).toBe(false);
    expect(guiaTrasCierreActiva('otros_ingresos')).toBe(false);
  });
});

describe('cómo se nombra lo que salió después del cierre', () => {
  it('usa el nombre de los subproductos del cultivo, no «rastrojo»', () => {
    const productos = [
      { papel: 'principal', articuloNombre: 'Tabaco' },
      { papel: 'subproducto', articuloNombre: 'Capote' },
      { papel: 'subproducto', articuloNombre: 'Capote' },
    ];
    expect(nombrarSubproductos(productos)).toBe('«Capote»');
    expect(nombrarSubproductos([])).toBe('un subproducto');
  });
});
