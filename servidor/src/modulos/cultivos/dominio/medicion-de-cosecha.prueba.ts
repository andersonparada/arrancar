import { describe, expect, it } from 'vitest';
import { CosechaInvalida } from './errores-de-cosechas.js';
import { medirProducto, toneladasDeVolumen } from './medicion-de-cosecha.js';

describe('toneladasDeVolumen', () => {
  it('multiplica el volumen por la densidad', () => {
    expect(toneladasDeVolumen('120', '0.6')).toBe('72.0000');
  });

  it('conserva los decimales de las dos cifras', () => {
    expect(toneladasDeVolumen('10.5', '0.75')).toBe('7.8750');
  });
});

describe('medirProducto', () => {
  it('sin merma entra lo medido y no hay cantidad bruta', () => {
    expect(medirProducto('100', null)).toEqual({ neta: 1_000_000n, bruta: null });
  });

  it('con merma normal entra lo medido por uno menos la merma, y se guarda lo medido', () => {
    expect(medirProducto('100', '15')).toEqual({ neta: 850_000n, bruta: 1_000_000n });
  });

  it('una merma de cero no deja cantidad bruta', () => {
    expect(medirProducto('100', '0').bruta).toBeNull();
  });

  it('exige una cantidad mayor que cero', () => {
    expect(() => medirProducto('0', null)).toThrow(CosechaInvalida);
  });
});
