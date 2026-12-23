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
  const linea = {
    descartadaEl: '2025-12-15',
    hoy: '2026-02-01',
    inicioContable: '2026-01-01',
    fechaDeEfecto: '2025-12-10',
  };

  it('es la descartada antes del inicio, de un documento anterior, que se devuelve ya empezada la contabilidad', () => {
    expect(quedoFueraDeLaPuente(linea)).toBe(true);
    expect(quedoFueraDeLaPuente({ ...linea, hoy: '2026-01-01' })).toBe(true);
  });

  it.each([
    ['sin inicio contable', { inicioContable: null }],
    ['descartada el día del inicio', { descartadaEl: '2026-01-01' }],
    ['devuelta antes del inicio', { hoy: '2025-12-31' }],
    ['de un documento con efecto el día del inicio', { fechaDeEfecto: '2026-01-01' }],
  ])('no es la %s', (_, cambios) => {
    expect(quedoFueraDeLaPuente({ ...linea, ...cambios })).toBe(false);
  });
});
