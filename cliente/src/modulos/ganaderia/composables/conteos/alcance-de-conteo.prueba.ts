import { describe, expect, it } from 'vitest';
import { alcanceValido, potreroDelCorte } from './alcance-de-conteo';

describe('alcance del conteo', () => {
  it('toma «por finca» si la configuración no dice «potrero»', () => {
    expect(alcanceValido('potrero')).toBe('potrero');
    expect(alcanceValido(undefined)).toBe('finca');
    expect(alcanceValido('otra cosa')).toBe('finca');
  });

  it('nombra el potrero del corte solo en un conteo por potrero', () => {
    expect(potreroDelCorte('finca', { parcelaId: null })).toBeNull();
    expect(potreroDelCorte('potrero', { parcelaId: null })).toBe('Sin potrero');
    expect(potreroDelCorte('potrero', { parcelaId: 'p1', parcelaNombre: 'La Loma' })).toBe('La Loma');
  });
});
