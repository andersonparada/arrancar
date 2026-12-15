import { describe, expect, it } from 'vitest';
import { insigniaDeBaja, insigniaDeVenta } from './insignias-de-salidas';

const venta = { estado: 'vigente' as const, sinDocumento: false, enRojo: false, documentoAnulado: false };

describe('insignias de salidas', () => {
  it('venta: sin documento, vencida, documento anulado o nada', () => {
    expect(insigniaDeVenta({ ...venta, sinDocumento: true })).toBe('Sin documento');
    expect(insigniaDeVenta({ ...venta, sinDocumento: true, enRojo: true })).toBe('Documento vencido');
    expect(insigniaDeVenta({ ...venta, documentoAnulado: true })).toBe('Documento anulado');
    expect(insigniaDeVenta(venta)).toBeUndefined();
    expect(insigniaDeVenta({ ...venta, estado: 'anulado', sinDocumento: true })).toBeUndefined();
  });
  it('baja: según su soporte', () => {
    expect(insigniaDeBaja({ estado: 'vigente', soporte: 'sin_soporte' })).toBe('Sin soporte');
    expect(insigniaDeBaja({ estado: 'vigente', soporte: 'debil' })).toBe('Soporte débil');
    expect(insigniaDeBaja({ estado: 'vigente', soporte: 'suficiente' })).toBeUndefined();
    expect(insigniaDeBaja({ estado: 'anulado', soporte: 'sin_soporte' })).toBeUndefined();
  });
});
