import { describe, expect, it } from 'vitest';
import { FormulaConCiclo } from '../errores-de-concepto.js';
import { analizarFormula } from './analizador.js';
import { ordenDeCalculo, referenciasDeFormulas } from './referencias-de-formulas.js';
import { usaAfiliacionLaFormula } from './usos-de-formula.js';

describe('una fórmula que usa afiliado_igss', () => {
  it('se reconoce, también dentro de si()', () => {
    expect(usaAfiliacionLaFormula(analizarFormula('si(afiliado_igss = 1, 1, 2)'))).toBe(true);
    expect(usaAfiliacionLaFormula(analizarFormula('salario_base'))).toBe(false);
  });
});

describe('referencias y orden de cálculo', () => {
  const concepto = (id: string, codigo: string, formula: string | null) => ({
    id,
    codigo,
    formula: formula === null ? null : analizarFormula(formula),
  });

  it('cada concepto con fórmula usa a los que nombra por código', () => {
    const referencias = referenciasDeFormulas([
      concepto('a', 'SUELDO', null),
      concepto('b', 'BONO', 'SUELDO * 0.1'),
      concepto('c', 'TOTAL', 'SUELDO + BONO + OTRO'),
    ]);

    expect(referencias).toEqual([
      { concepto: 'b', base: 'a' },
      { concepto: 'c', base: 'a' },
      { concepto: 'c', base: 'b' },
    ]);
  });

  it('cada concepto se calcula después de los que usa y a igualdad se respeta el orden dado', () => {
    const referencias = [
      { concepto: 'c', base: 'b' },
      { concepto: 'b', base: 'a' },
    ];

    expect(ordenDeCalculo(['c', 'x', 'b', 'a'], referencias)).toEqual(['x', 'a', 'b', 'c']);
  });

  it('un círculo no tiene orden', () => {
    const referencias = [
      { concepto: 'a', base: 'b' },
      { concepto: 'b', base: 'a' },
    ];

    expect(() => ordenDeCalculo(['a', 'b'], referencias)).toThrow(FormulaConCiclo);
  });

  it('no calcula el orden de más de 300 conceptos', () => {
    const ids = Array.from({ length: 301 }, (_, i) => String(i));

    expect(() => ordenDeCalculo(ids, [])).toThrow();
  });
});
