import { describe, expect, it } from 'vitest';
import { causaValida, conceptoDeLaSalida, pideCausa, pideConcepto } from './clasificacion-de-salida.js';
import { CausaDeDescarteNoAplica, CausaDeDescarteRequerida, ConceptoDeGastoRequerido } from './errores-de-salida.js';

const anterior = {
  enPuente: true,
  fechaEmision: '2025-12-10',
  fechaDeInicioDeLaEmpresa: '2026-01-01',
  contabilidadActiva: true,
};
const posterior = { ...anterior, fechaEmision: '2026-02-10' };

describe('la causa de un descarte', () => {
  it('se pide en una compra anterior al inicio de la empresa, con Contabilidad activa o apagada', () => {
    expect(pideCausa(anterior)).toBe(true);
    expect(pideCausa({ ...anterior, contabilidadActiva: false })).toBe(true);
    expect(() => causaValida(anterior, null)).toThrow(CausaDeDescarteRequerida);
    expect(causaValida(anterior, 'saldos_iniciales')).toBe('saldos_iniciales');
  });

  it('no aplica en una posterior, en la del día del inicio ni en una nota que no está en la puente', () => {
    expect(pideCausa(posterior)).toBe(false);
    expect(pideCausa({ ...anterior, fechaEmision: '2026-01-01' })).toBe(false);
    expect(pideCausa({ ...anterior, enPuente: false })).toBe(false);
    expect(() => causaValida(posterior, 'gasto')).toThrow(CausaDeDescarteNoAplica);
  });
});

describe('el concepto de gasto de un descarte', () => {
  it('se pide con Contabilidad activa cuando el costo va a resultados', () => {
    expect(() => conceptoDeLaSalida(posterior, { causa: null, conceptoDeGastoId: null })).toThrow(
      ConceptoDeGastoRequerido,
    );
    expect(() => conceptoDeLaSalida(anterior, { causa: 'gasto', conceptoDeGastoId: null })).toThrow(
      ConceptoDeGastoRequerido,
    );
  });

  it('con «ya está en los saldos iniciales» no se guarda ninguno', () => {
    expect(conceptoDeLaSalida(anterior, { causa: 'saldos_iniciales', conceptoDeGastoId: 'c-1' })).toBeNull();
  });

  it('con Contabilidad apagada es opcional y se guarda si viene', () => {
    const apagada = { ...posterior, contabilidadActiva: false };

    expect(pideConcepto(apagada, null)).toBe(false);
    expect(conceptoDeLaSalida(apagada, { causa: null, conceptoDeGastoId: null })).toBeNull();
    expect(conceptoDeLaSalida(apagada, { causa: null, conceptoDeGastoId: 'c-1' })).toBe('c-1');
  });
});
