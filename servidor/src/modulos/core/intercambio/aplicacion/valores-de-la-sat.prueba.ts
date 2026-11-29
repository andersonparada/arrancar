import { describe, expect, it } from 'vitest';
import {
  centavosATexto,
  conDecimales,
  esMarcaDeAnulado,
  leerAutorizacion,
  leerFechaDeLaSat,
  leerMonto,
  leerNit,
  unidadesDeMonto,
} from './valores-de-la-sat.js';

describe('valores de la SAT', () => {
  it('pasa la fecha con zona al reloj de la empresa y acepta la forma latina', () => {
    expect(leerFechaDeLaSat('2026-10-05T23:30:00.000-06:00', 'America/Guatemala')).toBe('2026-10-05');
    expect(leerFechaDeLaSat('2026-10-06T01:00:00Z', 'America/Guatemala')).toBe('2026-10-05');
    expect(leerFechaDeLaSat('5/10/2026 10:00:00', 'America/Guatemala')).toBe('2026-10-05');
    expect(leerFechaDeLaSat('2026-02-30', 'America/Guatemala')).toBeNull();
  });

  it('lee montos con decimales exactos, sin signo y con símbolo', () => {
    expect(leerMonto('Q 1,120.5', 2)).toBe('1120.50');
    expect(leerMonto('-12.345', 2)).toBe('12.35');
    expect(leerMonto('abc', 2)).toBeNull();
    expect(unidadesDeMonto('12.34')).toBe(1234n);
    expect(conDecimales('12.3450', 2)).toBe('12.35');
    expect(centavosATexto(5n)).toBe('0.05');
  });

  it('lee la autorización, el NIT y la marca de anulado', () => {
    expect(leerAutorizacion(' ABCDEF12-1111-4222-8333-444444444444 ')).toBe('abcdef12-1111-4222-8333-444444444444');
    expect(leerAutorizacion('no')).toBeNull();
    expect(leerNit('576937-k')).toBe('576937K');
    expect(leerNit('12-ab')).toBeNull();
    expect(esMarcaDeAnulado('Sí')).toBe(true);
    expect(esMarcaDeAnulado('No')).toBe(false);
  });
});
