import { describe, expect, it } from 'vitest';
import {
  elegirDevolucion,
  exigirDevolvible,
  exigirFechaDeDevolucion,
  revisarDevolucionAlPagar,
  type DevolucionAutorizada,
} from './devolucion.js';

const autorizada = (cambios: Partial<DevolucionAutorizada> = {}): DevolucionAutorizada => ({
  id: 'autorizacion',
  tipo: 'devolver',
  montoCentavos: 5000,
  resueltaPor: 'quien-autorizo',
  disponibleCentavos: 5000,
  ...cambios,
});
const entrega = { montoCentavos: 3000, usuarioId: 'quien-entrega' };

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
      caso: 'lo retenido de más en dos pagos',
      autorizadas: [autorizada({ tipo: 'devolver_de_mas' })],
      pedido: entrega,
      codigo: 'devolucion_en_un_solo_pago',
    },
  ])('rechaza: $caso', ({ autorizadas, pedido, codigo }) => {
    expect(() => elegirDevolucion(autorizadas, pedido)).toThrow(expect.objectContaining({ codigo }));
  });

  it('al pagar revisa quién paga', () => {
    expect(revisarDevolucionAlPagar(autorizada(), 'quien-entrega').id).toBe('autorizacion');
    expect(() => revisarDevolucionAlPagar(null, 'quien-entrega')).toThrow(/autorizada por otra persona/);
    expect(() => revisarDevolucionAlPagar(autorizada(), 'quien-autorizo')).toThrow(/Quien autorizó/);
  });

  it('no entrega más de lo que hoy se puede devolver', () => {
    expect(() => exigirDevolvible(3000, 3000)).not.toThrow();
    expect(() => exigirDevolvible(3000, 2999)).toThrow(/cambió/);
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
