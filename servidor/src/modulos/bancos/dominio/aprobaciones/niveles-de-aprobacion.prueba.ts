import { describe, expect, it } from 'vitest';
import { NivelesDeAprobacion } from './niveles-de-aprobacion.js';

const DOS_NIVELES = NivelesDeAprobacion.desde([
  { desdeCentavos: 500_000, aprobadores: 1 },
  { desdeCentavos: 5_000_000, aprobadores: 2 },
]);

describe('NivelesDeAprobacion', () => {
  it('lo que no alcanza el primer nivel no pide aprobación', () => {
    expect(DOS_NIVELES.para(499_999)).toEqual({ aprobadores: 0, nivel: null });
  });

  it('el umbral exacto del primer nivel pide una persona', () => {
    expect(DOS_NIVELES.para(500_000)).toEqual({ aprobadores: 1, nivel: 1 });
    expect(DOS_NIVELES.para(4_999_999)).toEqual({ aprobadores: 1, nivel: 1 });
  });

  it('el umbral exacto del segundo nivel pide dos personas', () => {
    expect(DOS_NIVELES.para(5_000_000)).toEqual({ aprobadores: 2, nivel: 2 });
  });

  it('el nivel por omisión (desde cero, una persona) alcanza cualquier monto', () => {
    const porOmision = NivelesDeAprobacion.desde([{ desdeCentavos: 0, aprobadores: 1 }]);
    expect(porOmision.para(1)).toEqual({ aprobadores: 1, nivel: 1 });
  });

  it('rechaza cero o tres niveles', () => {
    const nivel = { desdeCentavos: 0, aprobadores: 1 as const };
    expect(() => NivelesDeAprobacion.desde([])).toThrow();
    expect(() =>
      NivelesDeAprobacion.desde([nivel, { ...nivel, desdeCentavos: 1 }, { ...nivel, desdeCentavos: 2 }]),
    ).toThrow();
  });

  it('rechaza niveles que no crecen en monto o que bajan en aprobadores', () => {
    expect(() =>
      NivelesDeAprobacion.desde([
        { desdeCentavos: 100, aprobadores: 1 },
        { desdeCentavos: 100, aprobadores: 2 },
      ]),
    ).toThrow();
    expect(() =>
      NivelesDeAprobacion.desde([
        { desdeCentavos: 100, aprobadores: 2 },
        { desdeCentavos: 200, aprobadores: 1 },
      ]),
    ).toThrow();
  });
});
