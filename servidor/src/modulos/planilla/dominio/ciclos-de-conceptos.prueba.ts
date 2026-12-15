import { describe, expect, it } from 'vitest';
import { exigirSinCiclo, type Referencia } from './ciclos-de-conceptos.js';
import { ConceptoInvalido, FormulaConCiclo } from './errores-de-concepto.js';

const ref = (concepto: string, base: string): Referencia => ({ concepto, base });

describe('ciclos entre conceptos', () => {
  it('acepta bases que no se cierran', () => {
    const existentes = [ref('B', 'C'), ref('C', 'D')];

    expect(() => exigirSinCiclo(existentes, { conceptoId: 'A', basesIds: ['B', 'C'] })).not.toThrow();
  });

  it('rechaza un concepto que se usa a sí mismo', () => {
    expect(() => exigirSinCiclo([], { conceptoId: 'A', basesIds: ['A'] })).toThrow(FormulaConCiclo);
  });

  it('rechaza un ciclo directo', () => {
    expect(() => exigirSinCiclo([ref('B', 'A')], { conceptoId: 'A', basesIds: ['B'] })).toThrow(FormulaConCiclo);
  });

  it('rechaza un ciclo indirecto por toda la cadena', () => {
    const existentes = [ref('B', 'C'), ref('C', 'D'), ref('D', 'A')];

    expect(() => exigirSinCiclo(existentes, { conceptoId: 'A', basesIds: ['B'] })).toThrow(FormulaConCiclo);
  });

  it('las bases anteriores del concepto que cambia no cuentan', () => {
    const existentes = [ref('A', 'B'), ref('B', 'C')];

    expect(() => exigirSinCiclo(existentes, { conceptoId: 'B', basesIds: ['D'] })).not.toThrow();
  });

  it('un concepto puede ser base de varios (diamante) sin que sea un ciclo', () => {
    const existentes = [ref('B', 'D'), ref('C', 'D')];

    expect(() => exigirSinCiclo(existentes, { conceptoId: 'A', basesIds: ['B', 'C'] })).not.toThrow();
  });

  it('limita las referencias de la empresa a 2,000', () => {
    const existentes = Array.from({ length: 2000 }, (_, i) => ref(`C${i}`, `D${i}`));

    expect(() => exigirSinCiclo(existentes, { conceptoId: 'A', basesIds: ['B'] })).toThrow(ConceptoInvalido);
  });
});
