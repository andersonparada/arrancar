import { describe, expect, it } from 'vitest';
import { numeroImpreso } from './numero-impreso.js';

describe('número impreso', () => {
  it('lleva seis dígitos y el prefijo', () => {
    expect(numeroImpreso('CV', { numero: 123, anio: 0 })).toBe('CV-000123');
  });

  it('con reinicio anual lleva el año', () => {
    expect(numeroImpreso('CV', { numero: 123, anio: 2026 })).toBe('CV-2026-000123');
  });

  it('crece si pasa de 999999', () => {
    expect(numeroImpreso('RC', { numero: 1_234_567, anio: 0 })).toBe('RC-1234567');
  });

  it('coincide con la forma que la base exige del número impreso', () => {
    expect(numeroImpreso('CV', { numero: 7, anio: 2026 })).toMatch(/^[A-Z0-9]{2,6}-([0-9]{4}-)?[0-9]{6,}$/);
  });
});
