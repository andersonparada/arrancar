import { describe, expect, it } from 'vitest';
import {
  esUltimoDiaDelMes,
  estimacionTras,
  exigirEstimacionValida,
  proponerDeterioro,
  valorNetoRealizable,
  type BaseDelDeterioro,
} from './deterioro.js';
import { DeterioroMayorQueElValor, ReversionMayorQueLaEstimacion } from './errores-de-deterioro.js';
import { DocumentoInvalido } from './errores-de-kardex.js';

const base = (cambios: Partial<BaseDelDeterioro> = {}): BaseDelDeterioro => ({
  valorDelKardexCentavos: 100_000n,
  estimacionVigenteCentavos: 0n,
  cantidadEvaluada: 1_000_000n,
  vnrUnitarioEnMillonesimas: 7_500_000n,
  ...cambios,
});

describe('valorNetoRealizable', () => {
  it('multiplica cantidad por VNR y redondea al centavo hacia arriba', () => {
    expect(valorNetoRealizable(1_000_000n, 7_500_000n)).toBe(75_000n);
    expect(valorNetoRealizable(10_000n, 1_005_000n)).toBe(101n);
    expect(valorNetoRealizable(10_000n, 1_004_900n)).toBe(100n);
  });
});

describe('proponerDeterioro', () => {
  it('propone un deterioro por lo que el valor pasa del VNR', () => {
    expect(proponerDeterioro(base())).toEqual({ clase: 'deterioro', montoCentavos: 25_000n });
  });

  it('descuenta la estimación vigente', () => {
    const propuesta = proponerDeterioro(base({ estimacionVigenteCentavos: 10_000n }));
    expect(propuesta).toEqual({ clase: 'deterioro', montoCentavos: 15_000n });
  });

  it('propone una reversión cuando la estimación sobra, y nunca más que ella', () => {
    const propuesta = proponerDeterioro(base({ estimacionVigenteCentavos: 40_000n }));
    expect(propuesta).toEqual({ clase: 'reversion', montoCentavos: 15_000n });
    const sinPerdida = proponerDeterioro(
      base({ estimacionVigenteCentavos: 5_000n, vnrUnitarioEnMillonesimas: 11_000_000n }),
    );
    expect(sinPerdida).toEqual({ clase: 'reversion', montoCentavos: 5_000n });
  });

  it('rechaza cuando no hay diferencia', () => {
    expect(() => proponerDeterioro(base({ estimacionVigenteCentavos: 25_000n }))).toThrow(DocumentoInvalido);
  });
});

describe('la estimación', () => {
  it('suma los deterioros y resta las reversiones', () => {
    expect(estimacionTras('deterioro', 500n, 1_000n)).toBe(1_500n);
    expect(estimacionTras('reversion', 500n, 1_000n)).toBe(500n);
  });

  it('no puede pasar del valor del kardex ni quedar negativa', () => {
    const limites = { valorDelKardexCentavos: 1_000n, estimacionVigenteCentavos: 300n };
    expect(() => exigirEstimacionValida({ ...limites, resultante: 1_000n })).not.toThrow();
    expect(() => exigirEstimacionValida({ ...limites, resultante: 0n })).not.toThrow();
    expect(() => exigirEstimacionValida({ ...limites, resultante: 1_001n })).toThrow(DeterioroMayorQueElValor);
    expect(() => exigirEstimacionValida({ ...limites, resultante: -1n })).toThrow(ReversionMayorQueLaEstimacion);
  });
});

describe('esUltimoDiaDelMes', () => {
  it('reconoce los últimos días, también en febrero y año bisiesto', () => {
    expect(esUltimoDiaDelMes('2026-11-30')).toBe(true);
    expect(esUltimoDiaDelMes('2026-12-31')).toBe(true);
    expect(esUltimoDiaDelMes('2026-02-28')).toBe(true);
    expect(esUltimoDiaDelMes('2028-02-28')).toBe(false);
    expect(esUltimoDiaDelMes('2028-02-29')).toBe(true);
    expect(esUltimoDiaDelMes('2026-11-29')).toBe(false);
  });
});
