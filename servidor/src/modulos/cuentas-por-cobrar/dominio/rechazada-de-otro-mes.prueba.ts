import { describe, expect, it } from 'vitest';
import { AVISO_DE_ENTREGAR_LA_NUEVA, avisosDeLaSustituta, esDeOtroMes } from './rechazada-de-otro-mes.js';

describe('rechazada de otro mes', () => {
  it('compara año y mes, no el día', () => {
    expect(esDeOtroMes('2026-12-01', '2026-12-31')).toBe(false);
    expect(esDeOtroMes('2025-12-31', '2026-12-31')).toBe(true);
  });

  it('solo en otro mes pide revisar la declaración; siempre, entregar la nueva', () => {
    expect(avisosDeLaSustituta('2026-12-01', '2026-12-02')).toEqual([AVISO_DE_ENTREGAR_LA_NUEVA]);
    expect(avisosDeLaSustituta('2026-11-30', '2026-12-02')[0]).toContain('El IVA es de 11/2026');
  });
});
