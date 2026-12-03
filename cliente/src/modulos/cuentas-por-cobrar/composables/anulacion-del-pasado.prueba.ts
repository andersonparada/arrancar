import { describe, expect, it } from 'vitest';
import { esDelPasado } from './anulacion-del-pasado';

describe('esDelPasado', () => {
  it('una venta de la caja directa de un día anterior es del pasado', () => {
    expect(esDelPasado({ turnoId: null, fecha: '2026-11-29' }, '2026-11-30')).toBe(true);
  });

  it('una venta de la caja directa de hoy no lo es', () => {
    expect(esDelPasado({ turnoId: null, fecha: '2026-11-30' }, '2026-11-30')).toBe(false);
  });

  it('una venta de un turno abierto que pasó la medianoche no lo es: el servidor la trata como del turno abierto', () => {
    expect(esDelPasado({ turnoId: 't1', fecha: '2026-11-29' }, '2026-11-30')).toBe(false);
  });
});
