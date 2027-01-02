import { describe, expect, it } from 'vitest';
import { idsDelRespaldo } from './mismo-respaldo.js';

const PARES = [
  { ventaId: 'v1', facturaId: 'f1' },
  { ventaId: 'v2', facturaId: 'f1' },
  { ventaId: 'v3', facturaId: 'f3' },
];

describe('mismo respaldo', () => {
  it('la venta trae su factura y las otras ventas que esa factura cubre', () => {
    expect(idsDelRespaldo({ documentoId: 'v1', facturaId: null }, PARES)).toEqual(new Set(['v1', 'f1', 'v2']));
  });

  it('la factura trae las ventas que cubre', () => {
    expect(idsDelRespaldo({ documentoId: 'f3', facturaId: 'f3' }, PARES)).toEqual(new Set(['f3', 'v3']));
  });

  it('una venta sin factura es solo ella; con una factura guardada que ya no la cubre, las dos', () => {
    expect(idsDelRespaldo({ documentoId: 'v9', facturaId: null }, PARES)).toEqual(new Set(['v9']));
    expect(idsDelRespaldo({ documentoId: 'v9', facturaId: 'f9' }, [])).toEqual(new Set(['v9', 'f9']));
  });
});
