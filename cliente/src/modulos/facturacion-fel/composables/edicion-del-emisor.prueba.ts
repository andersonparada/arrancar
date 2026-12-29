import { describe, expect, it } from 'vitest';
import { situacionDe } from './edicion-del-emisor';

const resolucion = (vigenteDesde: string, vigenteHasta: string | null) => ({
  id: 'r',
  clase: 'pago_directo_isr' as const,
  numero: 'R-1',
  fecha: vigenteDesde,
  vigenteDesde,
  vigenteHasta,
});

describe('situación de una resolución', () => {
  it('cuenta los dos extremos como vigentes', () => {
    expect(situacionDe(resolucion('2027-01-01', null), '2027-01-01')).toBe('Vigente');
    expect(situacionDe(resolucion('2027-01-01', '2027-01-31'), '2027-01-31')).toBe('Vigente');
    expect(situacionDe(resolucion('2027-01-01', '2027-01-31'), '2027-02-01')).toBe('Vencida');
    expect(situacionDe(resolucion('2027-01-01', null), '2026-12-31')).toBe('Futura');
  });
});
