import { describe, expect, it } from 'vitest';
import { fraseDeAnulacionesPasadas, hayAnulacionesSinVer } from './anulaciones-pasadas';

const una = { cuantas: 1, ultimaEn: '2026-12-20T15:00:00+00:00' };

describe('aviso de anulaciones de días anteriores', () => {
  it('sin anulaciones no dice nada', () => {
    expect(hayAnulacionesSinVer(null, null)).toBe(false);
    expect(hayAnulacionesSinVer({ cuantas: 0, ultimaEn: null }, null)).toBe(false);
  });

  it('lo dado por visto no vuelve, hasta que hay una más reciente', () => {
    expect(hayAnulacionesSinVer(una, null)).toBe(true);
    expect(hayAnulacionesSinVer(una, una.ultimaEn)).toBe(false);
    expect(hayAnulacionesSinVer({ cuantas: 2, ultimaEn: '2026-12-21T08:00:00+00:00' }, una.ultimaEn)).toBe(true);
  });

  it('cuenta en singular y en plural', () => {
    expect(fraseDeAnulacionesPasadas(una)).toContain('una venta');
    expect(fraseDeAnulacionesPasadas({ ...una, cuantas: 3 })).toContain('3 ventas');
  });
});
