import { describe, expect, it } from 'vitest';
import { pideAprobacionPorOmision } from './concepto.js';

describe('pideAprobacionPorOmision', () => {
  it('un concepto común pide aprobación', () => {
    expect(pideAprobacionPorOmision({ claveDeSistema: null, esCargoBancario: false })).toBe(true);
  });

  it('un cargo del banco no la pide', () => {
    expect(pideAprobacionPorOmision({ claveDeSistema: null, esCargoBancario: true })).toBe(false);
  });

  it('un concepto de sistema que nunca se elige a mano no la pide', () => {
    expect(pideAprobacionPorOmision({ claveDeSistema: 'sin_clasificar', esCargoBancario: false })).toBe(false);
  });

  it('un reservado por un módulo, que se elige a mano con el módulo apagado, sí la pide', () => {
    expect(pideAprobacionPorOmision({ claveDeSistema: 'anticipo_por_liquidar', esCargoBancario: false })).toBe(true);
  });
});
