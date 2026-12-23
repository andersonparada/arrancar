import { describe, expect, it } from 'vitest';
import { motivoDeDescarteValido, quedoFueraDeLaPuente } from './descarte.js';
import { CostoInvalido } from './errores-de-costo.js';

describe('el motivo de un descarte', () => {
  it('se recorta y es obligatorio', () => {
    expect(motivoDeDescarteValido('  Era gasto ')).toBe('Era gasto');
    expect(() => motivoDeDescarteValido('   ')).toThrow(CostoInvalido);
  });
});

describe('una línea que quedó fuera de la puente', () => {
  const armada = new Date('2026-01-20T15:00:00.000Z');
  const linea = {
    descartadaEn: new Date('2026-01-08T15:00:00.000Z'),
    inicio: { fecha: '2026-01-01', aperturaArmadaEn: armada },
    fechaDeEfecto: '2025-12-10',
  };

  it('es la que ya estaba descartada al armar la apertura, de un documento anterior al inicio', () => {
    expect(quedoFueraDeLaPuente(linea)).toBe(true);
    expect(quedoFueraDeLaPuente({ ...linea, descartadaEn: new Date('2025-12-15T18:00:00.000Z') })).toBe(true);
  });

  it.each([
    ['sin Contabilidad o sin inicio', { inicio: null }],
    ['con la apertura sin armar', { inicio: { fecha: '2026-01-01', aperturaArmadaEn: null } }],
    ['descartada después de armarla', { descartadaEn: new Date('2026-01-25T15:00:00.000Z') }],
    ['de un documento con efecto el día del inicio', { fechaDeEfecto: '2026-01-01' }],
  ])('no es la %s', (_, cambios) => {
    expect(quedoFueraDeLaPuente({ ...linea, ...cambios })).toBe(false);
  });
});
