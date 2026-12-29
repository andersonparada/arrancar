import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { saldoConPalabra } from './saldo-con-palabra';

describe('saldos de Cuadraturas', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('una deuda normal se lee como saldo acreedor, sin signo', () => {
    expect(saldoConPalabra('-1360.00')).toBe(`${formatearMonto('1360.00')} acreedor`);
  });

  it('un saldo contrario a la naturaleza de la cuenta se nota por la palabra', () => {
    expect(saldoConPalabra('1360.00')).toBe(`${formatearMonto('1360.00')} deudor`);
  });

  it('en cero no lleva palabra', () => {
    expect(saldoConPalabra('0.00')).toBe(formatearMonto('0.00'));
    expect(saldoConPalabra('-0.00')).toBe(formatearMonto('0.00'));
  });
});
