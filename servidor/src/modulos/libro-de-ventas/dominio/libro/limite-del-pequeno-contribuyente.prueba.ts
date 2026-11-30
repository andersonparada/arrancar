import { describe, expect, it } from 'vitest';
import {
  AVISO_DEL_100_DEL_LIMITE,
  AVISO_DEL_80_DEL_LIMITE,
  avisoDelLimiteAnual,
  limiteDelAnio,
} from './limite-del-pequeno-contribuyente.js';

describe('límite anual del pequeño contribuyente', () => {
  const limites = { '2025': 500_000, '2026': 500_285 };

  it('toma el límite del año o, si no hay, el último anterior', () => {
    expect(limiteDelAnio(limites, 2026)).toBe(50_028_500);
    expect(limiteDelAnio(limites, 2027)).toBe(50_028_500);
    expect(limiteDelAnio(limites, 2025)).toBe(50_000_000);
    expect(limiteDelAnio(limites, 2024)).toBeNull();
  });

  it('avisa al pasar del 80 % y del 100 %, y no antes', () => {
    const limite = 100_000;

    expect(avisoDelLimiteAnual(80_000, limite)).toBeNull();
    expect(avisoDelLimiteAnual(80_001, limite)).toBe(AVISO_DEL_80_DEL_LIMITE);
    expect(avisoDelLimiteAnual(100_000, limite)).toBe(AVISO_DEL_80_DEL_LIMITE);
    expect(avisoDelLimiteAnual(100_001, limite)).toBe(AVISO_DEL_100_DEL_LIMITE);
  });

  it('sin límite no avisa', () => {
    expect(avisoDelLimiteAnual(999_999_999, null)).toBeNull();
  });
});
