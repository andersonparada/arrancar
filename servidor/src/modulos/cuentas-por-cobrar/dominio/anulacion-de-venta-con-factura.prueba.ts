import { describe, expect, it } from 'vitest';
import { anulacionDeLaFactura, exigirAnulable, motivoDeAnulacionDeVenta } from './anulacion-de-venta-con-factura.js';

const formal = { clase: 'formal', estado: 'vigente', estadoFiscal: 'transcrito', fecha: '2026-12-01' } as const;
const control = { ...formal, clase: 'control', estadoFiscal: 'no_aplica' } as const;
const HOY = '2026-12-10';

describe('anular una venta con factura', () => {
  it('solo la transcrita se anula desde la venta', () => {
    expect(() => exigirAnulable(formal)).not.toThrow();
    expect(() => exigirAnulable({ ...formal, estadoFiscal: 'certificado' })).toThrow('desde su documento');
    expect(() => exigirAnulable({ ...formal, estado: 'anulada' })).toThrow('ya está anulada');
  });

  it('pide la causa, y la fecha solo cuando la anuló la SAT', () => {
    const sat = { motivo: 'x', causa: 'fel_anulada_en_la_sat' } as const;

    expect(anulacionDeLaFactura(formal, { motivo: 'x', causa: 'error_de_captura' }, HOY)).toEqual({
      causa: 'error_de_captura',
      fecha: null,
    });
    expect(anulacionDeLaFactura(formal, { ...sat, fechaDeAnulacionSat: '2026-12-05' }, HOY)?.fecha).toBe('2026-12-05');
    expect(() => anulacionDeLaFactura(formal, { motivo: 'x' }, HOY)).toThrow('Diga si la SAT');
    expect(() => anulacionDeLaFactura(formal, sat, HOY)).toThrow('Escriba la fecha');
    expect(() => anulacionDeLaFactura(formal, { ...sat, fechaDeAnulacionSat: '2026-11-30' }, HOY)).toThrow('emisión');
  });

  it('una venta de control no lleva causa', () => {
    expect(anulacionDeLaFactura(control, { motivo: 'x' }, HOY)).toBeNull();
    expect(() => anulacionDeLaFactura(control, { motivo: 'x', causa: 'error_de_captura' }, HOY)).toThrow('control');
  });

  it('el motivo de una anulada en la SAT es más corto', () => {
    const largo = 'a'.repeat(256);

    expect(motivoDeAnulacionDeVenta({ motivo: largo, causa: 'error_de_captura' })).toBe(largo);
    expect(() => motivoDeAnulacionDeVenta({ motivo: largo, causa: 'fel_anulada_en_la_sat' })).toThrow('255');
  });
});
