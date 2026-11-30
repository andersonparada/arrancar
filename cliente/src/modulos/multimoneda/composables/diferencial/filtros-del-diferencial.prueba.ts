import { describe, expect, it } from 'vitest';
import { errorDelFiltro, filtroDeLaConsulta, filtrosPorOmision, nombreDelMes } from './filtros-del-diferencial';

describe('filtrosPorOmision', () => {
  it('toma el mes en curso y todas las monedas', () => {
    expect(filtrosPorOmision(new Date(2026, 10, 29))).toEqual({ mes: '2026-11', moneda: '' });
    expect(filtrosPorOmision(new Date(2026, 0, 3)).mes).toBe('2026-01');
  });
});

describe('errorDelFiltro', () => {
  it('acepta un mes válido', () => {
    expect(errorDelFiltro({ mes: '2026-05', moneda: '' })).toBeUndefined();
  });
  it('pide el mes si falta o está mal escrito', () => {
    expect(errorDelFiltro({ mes: '', moneda: '' })).toContain('Elija el mes');
    expect(errorDelFiltro({ mes: '2026-13', moneda: '' })).toContain('Elija el mes');
  });
});

describe('nombreDelMes', () => {
  it('escribe el mes con letras', () => {
    expect(nombreDelMes('2026-05')).toBe('mayo de 2026');
    expect(nombreDelMes('2026-12')).toBe('diciembre de 2026');
  });
  it('deja igual lo que no es un mes', () => {
    expect(nombreDelMes('hola')).toBe('hola');
  });
});

describe('filtroDeLaConsulta', () => {
  it('no manda la moneda si se piden todas', () => {
    expect(filtroDeLaConsulta({ mes: '2026-05', moneda: '' })).toEqual({ mes: '2026-05' });
    expect(filtroDeLaConsulta({ mes: '2026-05', moneda: 'USD' })).toEqual({ mes: '2026-05', moneda: 'USD' });
  });
});
