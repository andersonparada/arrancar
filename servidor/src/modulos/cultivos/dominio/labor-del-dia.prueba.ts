import { describe, expect, it } from 'vitest';
import { jornalesDe, lugarDe, textoDelLugar, unidadesDe } from './labor-del-dia.js';

const lote = { tipo: 'parcela' as const, id: 'p1', areaM2: null, cantidad: null };

describe('labor anotada en el día de la cuadrilla', () => {
  it('suma las partes exactas y redondea una sola vez', () => {
    expect(jornalesDe(Array.from({ length: 8 }, () => '0.6250'))).toBe('5.00');
    expect(jornalesDe(['0.6250'])).toBe('0.63');
    expect(jornalesDe([])).toBe('0.00');
  });

  it('las unidades quedan vacías si nadie tiene', () => {
    expect(unidadesDe([null, null])).toBeNull();
    expect(unidadesDe(['14.50', null, '0.25'])).toBe('14.75');
  });

  it('admite toda la siembra o un lote suyo', () => {
    const parcelas = [{ parcelaId: 'p1' }];

    expect(lugarDe([], parcelas)).toEqual({ parcelaId: null, areaM2: null });
    expect(lugarDe([lote], parcelas)).toEqual({ parcelaId: 'p1', areaM2: null });
  });

  it('rechaza dos lugares, una zona y un lote de otra siembra', () => {
    const parcelas = [{ parcelaId: 'p1' }];
    const codigo = { codigo: 'lugar_no_admitido' };

    expect(() => lugarDe([lote, lote], parcelas)).toThrowError(expect.objectContaining(codigo));
    expect(() => lugarDe([{ ...lote, tipo: 'zona' }], parcelas)).toThrowError(expect.objectContaining(codigo));
    expect(() => lugarDe([{ ...lote, id: 'otro' }], parcelas)).toThrowError(expect.objectContaining(codigo));
  });

  it('el texto del lugar no pasa de 120 letras', () => {
    expect(textoDelLugar('Papaya 2026', 'Lote 3')).toBe('Papaya 2026, Lote 3');
    expect(textoDelLugar('x'.repeat(130))).toHaveLength(120);
  });
});
