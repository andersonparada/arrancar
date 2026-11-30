import { describe, expect, it } from 'vitest';
import { DatoDeDecisionInvalido, DeudaSinTipoValido } from './errores-de-cheques-anulados.js';
import { avisoDeNitNulo, numeroDelCargo, tipoDelCargo } from './reconocer-deuda-de-cheque.js';

describe('numeroDelCargo', () => {
  it('usa el escrito sin espacios o, si no hay, «Cheque <n> de apertura»', () => {
    expect(numeroDelCargo('  F-100 ', '7')).toBe('F-100');
    expect(numeroDelCargo('', '7')).toBe('Cheque 7 de apertura');
    expect(numeroDelCargo('', 'Cheque 7')).toBe('Cheque 7 de apertura');
    expect(numeroDelCargo(null, null)).toBe('Cheque s/n de apertura');
  });

  it('no pasa de 50 caracteres', () => {
    expect(() => numeroDelCargo('x'.repeat(51), '7')).toThrow(DatoDeDecisionInvalido);
    expect(numeroDelCargo('x'.repeat(50), '7')).toHaveLength(50);
  });
});

describe('tipoDelCargo', () => {
  it('es factura por omisión y rechaza la nota de crédito y lo desconocido', () => {
    expect(tipoDelCargo(undefined)).toBe('factura');
    expect(tipoDelCargo('recibo')).toBe('recibo');
    expect(() => tipoDelCargo('nota_de_credito')).toThrow(DeudaSinTipoValido);
    expect(() => tipoDelCargo('pagare')).toThrow(DeudaSinTipoValido);
  });
});

describe('avisoDeNitNulo', () => {
  it('avisa solo sin NIT y desde Q30,000', () => {
    expect(avisoDeNitNulo(2_999_999, false)).toEqual([]);
    expect(avisoDeNitNulo(3_000_000, true)).toEqual([]);
    const [aviso] = avisoDeNitNulo(3_000_000, false);
    expect(aviso).toContain('Q30,000.00');
    expect(aviso).toContain('Decreto 20-2006');
  });
});
