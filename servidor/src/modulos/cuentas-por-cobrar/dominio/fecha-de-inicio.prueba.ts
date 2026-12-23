import { describe, expect, it } from 'vitest';
import { exigirFechaDesdeElInicio, type CargaDeLaEmpresa, type LoQueSeMueve } from './fecha-de-inicio.js';

const abierta: CargaDeLaEmpresa = { fechaDeInicio: '2026-01-01', cerrada: false };
const cerrada: CargaDeLaEmpresa = { ...abierta, cerrada: true };
const mensajeDe = (mueve: LoQueSeMueve, carga = abierta, fecha = '2025-12-20'): string | null => {
  try {
    exigirFechaDesdeElInicio(fecha, carga, mueve);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
};

describe('fecha mínima desde el inicio', () => {
  it('acepta el día de inicio, lo que no toca la carga y la empresa sin fecha de inicio', () => {
    expect(mensajeDe({ deudaInicial: true }, abierta, '2026-01-01')).toBeNull();
    expect(mensajeDe({})).toBeNull();
    expect(mensajeDe({ deudaInicial: true }, { fechaDeInicio: null, cerrada: false })).toBeNull();
  });

  it('dice qué hacer con una deuda inicial, según la carga', () => {
    expect(mensajeDe({ deudaInicial: true })).toBe(
      'La fecha no puede ser anterior al 01/01/2026 (fecha de inicio). Lo cobrado antes ya debe venir rebajado en el saldo inicial: corríjalo o use la cuenta de apertura.',
    );
    expect(mensajeDe({ deudaInicial: true }, cerrada)).toContain('en el saldo inicial: use la cuenta de apertura.');
  });

  it('un saldo a favor, una nota inicial y el dinero sin documento van en Saldos iniciales', () => {
    expect(mensajeDe({ favorInicial: true })).toContain('Lo aplicado o devuelto antes');
    expect(mensajeDe({ favorInicial: true }, cerrada)).toContain('reabrir la carga inicial');
    expect(mensajeDe({ dineroSinDocumento: true })).toBe(
      'El dinero recibido antes del 01/01/2026 (fecha de inicio) se carga en Saldos iniciales como saldo a favor.',
    );
    expect(mensajeDe({ dineroSinDocumento: true }, cerrada)).toContain('reabrir la carga inicial');
  });
});
