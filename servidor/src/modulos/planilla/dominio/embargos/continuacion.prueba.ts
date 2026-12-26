import { describe, expect, it } from 'vitest';
import { continuacionDe, type OrdenPorContinuar } from './continuacion.js';
import { ContinuacionInvalida } from './errores-de-continuacion.js';

const nueva = { trabajadorId: 'persona', clase: 'embargo_alimentos' };
const anterior: OrdenPorContinuar = {
  originalId: 'primera',
  ...nueva,
  fechaDeNotificacion: '2026-01-10',
  resolucionRecibidaEl: '2026-03-04',
};

describe('continuacionDe', () => {
  it('conserva la recepción de la primera y compara el oficio con la de la resolución', () => {
    expect(continuacionDe(anterior, nueva)).toEqual({
      ordenOriginalId: 'primera',
      fechaDeNotificacion: '2026-01-10',
      oficioHasta: '2026-03-04',
    });
  });

  it.each([
    ['sin la orden anterior', null],
    ['de otra persona', { ...anterior, trabajadorId: 'otra' }],
    ['de otra clase', { ...anterior, clase: 'embargo_comun' }],
    ['sin la resolución que la terminó', { ...anterior, resolucionRecibidaEl: null }],
  ])('no continúa %s', (_caso, orden) => {
    expect(() => continuacionDe(orden, nueva)).toThrow(ContinuacionInvalida);
  });
});
