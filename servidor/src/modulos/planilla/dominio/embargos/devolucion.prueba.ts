import { describe, expect, it } from 'vitest';
import {
  elegirDevolucion,
  exigirFechaDeDevolucion,
  revisarDevolucionAlPagar,
  type DevolucionAutorizada,
} from './devolucion.js';

const autorizada = (cambios: Partial<DevolucionAutorizada> = {}): DevolucionAutorizada => ({
  id: 'autorizacion',
  resueltaPor: 'quien-autorizo',
  disponibleCentavos: 5000,
  ...cambios,
});
const entrega = { montoCentavos: 3000, devolvibleCentavos: 5000, usuarioId: 'quien-entrega' };

describe('la autorización con que sale la devolución de un embargo', () => {
  it('elige la de otra persona con cupo', () => {
    const chica = autorizada({ id: 'chica', disponibleCentavos: 1000 });

    expect(elegirDevolucion([chica, autorizada()], entrega).id).toBe('autorizacion');
  });

  it.each([
    { caso: 'sin ninguna', autorizadas: [], pedido: entrega, codigo: 'devolucion_sin_autorizar' },
    {
      caso: 'quien autorizó',
      autorizadas: [autorizada()],
      pedido: { ...entrega, usuarioId: 'quien-autorizo' },
      codigo: 'devuelve_otra_persona',
    },
    {
      caso: 'sin saber quién autorizó',
      autorizadas: [autorizada({ resueltaPor: null })],
      pedido: entrega,
      codigo: 'devuelve_otra_persona',
    },
    {
      caso: 'sin cupo',
      autorizadas: [autorizada({ disponibleCentavos: 2999 })],
      pedido: entrega,
      codigo: 'devolucion_excede_lo_autorizado',
    },
    {
      caso: 'lo devolvible bajó',
      autorizadas: [autorizada()],
      pedido: { ...entrega, devolvibleCentavos: 2999 },
      codigo: 'autorizacion_desactualizada',
    },
  ])('rechaza: $caso', ({ autorizadas, pedido, codigo }) => {
    expect(() => elegirDevolucion(autorizadas, pedido)).toThrow(expect.objectContaining({ codigo }));
  });

  it('al pagar revisa lo mismo', () => {
    expect(() => revisarDevolucionAlPagar(autorizada(), entrega)).not.toThrow();
    expect(() => revisarDevolucionAlPagar(null, entrega)).toThrow(/autorizada por otra persona/);
    expect(() => revisarDevolucionAlPagar(autorizada(), { ...entrega, devolvibleCentavos: 0 })).toThrow(/cambió/);
  });
});

describe('la fecha de la devolución', () => {
  it('dice desde qué día se puede', () => {
    expect(() => exigirFechaDeDevolucion('2026-12-24', '2026-12-27')).toThrow(/del 27\/12\/2026 en adelante/);
  });

  it('el mismo día vale', () => {
    expect(() => exigirFechaDeDevolucion('2026-12-27', '2026-12-27')).not.toThrow();
  });
});
