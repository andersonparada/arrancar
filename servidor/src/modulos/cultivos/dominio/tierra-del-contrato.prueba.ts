import { describe, expect, it } from 'vitest';
import { mandaEnElRango, mandaEl, ocupaTodoElContrato, tieneTierraDe } from './tierra-del-contrato.js';

const division = (parcelaId: string, superficieUtilM2: string | null, activa = true) => ({
  ...{ parcelaId, madreId: 't', superficieUtilM2, activa },
  madreSuperficieUtilM2: '100.00',
});
const terreno = { parcelaIds: ['t'], divisiones: [division('l1', '60.00'), division('l2', '40.00')] };
const cubiertas = [{ parcelaId: 'l1', desde: '2026-03-01', hasta: '2026-06-30' }];

describe('la tierra de una siembra que es de un contrato', () => {
  it('cuenta la parcela del contrato y sus divisiones', () => {
    expect(tieneTierraDe(terreno, ['l2'])).toBe(true);
    expect(tieneTierraDe(terreno, ['t'])).toBe(true);
    expect(tieneTierraDe(terreno, ['otra'])).toBe(false);
  });

  it('manda solo dentro de sus tramos', () => {
    expect(mandaEl({ cubiertas }, 'l1', '2026-03-01')).toBe(true);
    expect(mandaEl({ cubiertas }, 'l1', '2026-07-01')).toBe(false);
    expect(mandaEl({ cubiertas }, 'l2', '2026-04-01')).toBe(false);
    expect(mandaEnElRango({ cubiertas }, 'l1', { desde: '2026-06-30', hasta: null })).toBe(true);
    expect(mandaEnElRango({ cubiertas }, 'l1', { desde: null, hasta: '2026-02-28' })).toBe(false);
  });

  it('el terreno queda ocupado si lo están él o todas sus divisiones sin que quede tierra por dividir', () => {
    expect(ocupaTodoElContrato(terreno, new Set(['t']))).toBe(true);
    expect(ocupaTodoElContrato(terreno, new Set(['l1', 'l2']))).toBe(true);
    expect(ocupaTodoElContrato(terreno, new Set(['l1']))).toBe(false);
  });

  it('con tierra sin dividir no queda ocupado; una división inactiva no cuenta', () => {
    const conResto = { parcelaIds: ['t'], divisiones: [division('l1', '60.00')] };
    const conInactiva = { parcelaIds: ['t'], divisiones: [division('l1', '100.00'), division('l2', '40.00', false)] };

    expect(ocupaTodoElContrato(conResto, new Set(['l1']))).toBe(false);
    expect(ocupaTodoElContrato(conInactiva, new Set(['l1']))).toBe(true);
  });
});
