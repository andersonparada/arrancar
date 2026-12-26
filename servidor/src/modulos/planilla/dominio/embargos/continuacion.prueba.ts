import { describe, expect, it } from 'vitest';
import { antecesorasDe, continuacionDe, type OrdenPorContinuar } from './continuacion.js';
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

describe('antecesorasDe', () => {
  const eslabon = (id: string, originalId: string | null, descartada = false) => ({
    id,
    originalId,
    registradaEn: `2026-01-0${id.at(-1)}`,
    descartada,
  });

  it('a cada continuación la anteceden la primera y las registradas antes; la descartada no reemplaza a ninguna', () => {
    const cadena = [eslabon('a1', null), eslabon('a2', 'a1', true), eslabon('a3', 'a1'), eslabon('b4', null)];

    expect([...antecesorasDe(cadena)]).toEqual([['a3', ['a1', 'a2']]]);
  });
});
