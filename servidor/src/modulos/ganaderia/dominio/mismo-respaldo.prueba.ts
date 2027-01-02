import { describe, expect, it } from 'vitest';
import {
  chocan,
  excluidosDe,
  paresDelCandidato,
  porPreguntar,
  porPreguntarParaOfrecer,
  type Respaldo,
} from './mismo-respaldo.js';

const venta = (documentoId: string): Respaldo => ({ modulo: 'cuentas-por-cobrar', documentoId });
const factura = (documentoId: string): Respaldo => ({ modulo: 'libro-de-ventas', documentoId });

/** La factura f1 cubre las ventas v1 y v2; la f3, la v3. */
const PARES = [
  { ventaId: 'v1', facturaId: 'f1' },
  { ventaId: 'v2', facturaId: 'f1' },
  { ventaId: 'v3', facturaId: 'f3' },
];

describe('dos respaldos chocan', () => {
  it('si son el mismo documento', () => {
    expect(chocan(venta('v1'), venta('v1'), [])).toBe(true);
    expect(chocan(factura('f1'), factura('f1'), [])).toBe(true);
    expect(chocan(venta('x'), factura('x'), [])).toBe(false);
  });

  it('si uno es la factura y el otro una venta que cubre, en cualquier orden', () => {
    expect(chocan(factura('f1'), venta('v2'), PARES)).toBe(true);
    expect(chocan(venta('v2'), factura('f1'), PARES)).toBe(true);
    expect(chocan(venta('v3'), factura('f1'), PARES)).toBe(false);
  });

  it('no por compartir solo la factura', () => {
    expect(chocan(venta('v1'), venta('v2'), PARES)).toBe(false);
  });
});

describe('lo que se pregunta y lo que no se ofrece', () => {
  it('al ligar, solo los pares del candidato', () => {
    expect(porPreguntar([venta('v1')])).toEqual({ ventaIds: ['v1'], facturaIds: [] });
    expect(porPreguntar([factura('f1')])).toEqual({ ventaIds: [], facturaIds: ['f1'] });
    expect(paresDelCandidato(venta('v1'), PARES)).toEqual([{ ventaId: 'v1', facturaId: 'f1' }]);
    expect(paresDelCandidato(factura('f1'), PARES)).toHaveLength(2);
  });

  it('el Libro no ofrece las facturas ligadas ni las de las ventas ligadas', () => {
    const ligados = [venta('v1'), factura('f9')];

    expect(porPreguntarParaOfrecer('libro-de-ventas', ligados)).toEqual({ ventaIds: ['v1'], facturaIds: [] });
    expect(excluidosDe('libro-de-ventas', ligados, PARES)).toEqual(['f9', 'f1']);
  });

  it('la cartera no ofrece las ventas ligadas ni las de las facturas ligadas, y sí la otra de una misma factura', () => {
    expect(excluidosDe('cuentas-por-cobrar', [venta('v1')], PARES)).toEqual(['v1']);
    expect(excluidosDe('cuentas-por-cobrar', [factura('f1')], PARES)).toEqual(['v1', 'v2']);
  });
});
