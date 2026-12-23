import { describe, expect, it } from 'vitest';
import type { Venta } from '../../servicios/ventas.api';
import {
  faltaPorCubrir,
  lineasConLote,
  lotesPedidos,
  lotesPorOmision,
  problemaDeLaEntrega,
  seCobraAlEntregar,
  type CatalogoDeLaEntrega,
} from './edicion-de-entrega';

const pedido = (cambios: Partial<Venta> = {}) =>
  ({
    condicion: 'contado',
    total: '100.00',
    pagos: [
      { monto: '40.00', vigente: true },
      { monto: '10.00', vigente: false },
    ],
    lineas: [{ id: 'l1', productoId: 'p1', descripcion: 'Vacuna', cantidad: '2' }],
    ...cambios,
  }) as Venta;

const lote = (id: string, vence: string | null) => ({ id, codigo: id, fechaDeVencimiento: vence, disponible: '5' });

const catalogo = {
  hoy: '2026-05-10',
  productos: [{ id: 'p1', articuloId: 'a1', descarga: 'existencia' }],
  articulos: [
    {
      articuloId: 'a1',
      manejaLotes: true,
      lotes: [lote('sin', null), lote('viejo', '2026-05-09'), lote('pronto', '2026-06-01')],
    },
  ],
} as unknown as CatalogoDeLaEntrega;

describe('entrega de un pedido', () => {
  it('calcula lo que falta sin contar pagos anulados', () => {
    expect(faltaPorCubrir(pedido())).toBe(6000);
    expect(seCobraAlEntregar(pedido())).toBe(true);
    expect(seCobraAlEntregar(pedido({ condicion: 'credito' }))).toBe(false);
  });

  it('ofrece los lotes vigentes, el que vence antes primero', () => {
    const lineas = lineasConLote(pedido(), catalogo);
    expect(lineas[0]!.lotes.map(({ id }) => id)).toEqual(['pronto', 'sin']);
    const elegidos = lotesPorOmision(lineas);
    expect(lotesPedidos(lineas, elegidos)).toEqual([{ lineaId: 'l1', loteId: 'pronto' }]);
  });

  it('pide el lote y el cobro justo', () => {
    const lineas = lineasConLote(pedido(), catalogo);
    const elegidos = lotesPorOmision(lineas);
    expect(problemaDeLaEntrega(pedido(), { cobrado: 6000, lineas, elegidos: {} })).toContain('Vacuna');
    expect(problemaDeLaEntrega(pedido(), { cobrado: 5000, lineas, elegidos })).toContain('exactamente');
    expect(problemaDeLaEntrega(pedido(), { cobrado: 6000, lineas, elegidos })).toBeNull();
    const mixto = pedido({ condicion: 'mixto' });
    expect(problemaDeLaEntrega(mixto, { cobrado: 0, lineas, elegidos })).toBeNull();
    expect(problemaDeLaEntrega(mixto, { cobrado: 7000, lineas, elegidos })).toContain('pasa');
  });
});
