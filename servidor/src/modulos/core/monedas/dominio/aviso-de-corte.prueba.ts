import { describe, expect, it } from 'vitest';
import { AVISO_DE_CORTE_QUE_NO_ES_FIN_DE_MES, avisoDeCorteQueNoEsFinDeMes, esFinDeMes } from './aviso-de-corte.js';

describe('aviso de corte que no es fin de mes (U-9)', () => {
  it('reconoce el último día de cada mes, también en año bisiesto', () => {
    expect(esFinDeMes('2026-12-31')).toBe(true);
    expect(esFinDeMes('2028-02-29')).toBe(true);
    expect(esFinDeMes('2027-02-28')).toBe(true);
    expect(esFinDeMes('2026-12-30')).toBe(false);
  });

  it('avisa solo si la moneda no es quetzales y el corte no es fin de mes', () => {
    expect(avisoDeCorteQueNoEsFinDeMes({ moneda: 'USD', corte: '2026-12-14' })).toBe(
      AVISO_DE_CORTE_QUE_NO_ES_FIN_DE_MES,
    );
    expect(avisoDeCorteQueNoEsFinDeMes({ moneda: 'USD', corte: '2026-12-31' })).toBeNull();
    expect(avisoDeCorteQueNoEsFinDeMes({ moneda: 'GTQ', corte: '2026-12-14' })).toBeNull();
  });
});
