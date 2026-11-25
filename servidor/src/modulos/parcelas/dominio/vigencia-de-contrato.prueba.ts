import { describe, expect, it } from 'vitest';
import { contratoVigenteEn, venceProntoEn, type ContratoParaVigencia } from './vigencia-de-contrato.js';

const contrato = (cambios: Partial<ContratoParaVigencia>): ContratoParaVigencia => ({
  estado: 'vigente',
  fechaDeInicio: '2023-01-01',
  fechaDeFin: '2025-12-31',
  prorrogaAutomatica: false,
  fechaDeTerminacion: null,
  ...cambios,
});

describe('vigencia de un contrato', () => {
  it('sin prórroga deja de regir después de su fecha de fin', () => {
    expect(contratoVigenteEn(contrato({}), '2025-12-31')).toBe(true);
    expect(contratoVigenteEn(contrato({}), '2026-11-25')).toBe(false);
  });

  it('con prórroga automática rige mientras siga vigente, como un indefinido', () => {
    const prorrogado = contrato({ prorrogaAutomatica: true });

    expect(contratoVigenteEn(prorrogado, '2026-11-25')).toBe(true);
    expect(
      contratoVigenteEn({ ...prorrogado, estado: 'terminado', fechaDeTerminacion: '2026-03-31' }, '2026-04-01'),
    ).toBe(false);
  });

  it('con prórroga automática no se marca como por vencer', () => {
    expect(venceProntoEn(contrato({}), '2025-11-25')).toBe(true);
    expect(venceProntoEn(contrato({ prorrogaAutomatica: true }), '2025-11-25')).toBe(false);
  });
});
