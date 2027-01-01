import { describe, expect, it } from 'vitest';
import { costoDelTramo, planDeDevolucionPorFacturar, type SaldoDeEntrada } from './devolucion-por-facturar.js';
import { numeroDeValeNormalizado, situacionDe } from './entrada-por-facturar.js';
import { DevolucionMayorQueLoPorFacturar } from './errores-de-por-facturar.js';
import { DevolucionAntesDeLaEntrada } from './errores-de-recepcion.js';

/** 3 unidades por Q89.29 (caso 13 de ME-LLEGO). */
const saldo = (cambios: Partial<SaldoDeEntrada> = {}): SaldoDeEntrada => ({
  movimientoId: 'm1',
  articuloId: 'a1',
  loteId: null,
  cantidad: 30_000n,
  devuelta: 0n,
  ligada: 0n,
  deBaja: 0n,
  costoCentavos: 8_929n,
  costoQuitado: 0n,
  ...cambios,
});

const renglon = (cantidad: bigint) => ({
  articuloId: 'a1',
  loteId: null,
  cantidad,
  cantidadEscrita: null,
  unidadEscritaId: null,
  costoTotal: 0n,
});

const devolver = (renglones: bigint[], cambios: { fecha?: string; saldo?: SaldoDeEntrada } = {}) =>
  planDeDevolucionPorFacturar({
    fecha: cambios.fecha ?? '2026-12-20',
    entrada: { id: 'e1', fecha: '2026-12-10', bodegaId: 'b1' },
    motivo: 'Llegó roto',
    seLaLlevo: 'El piloto',
    observaciones: null,
    renglones: renglones.map((cantidad) => ({ saldo: cambios.saldo ?? saldo(), renglon: renglon(cantidad) })),
  });

describe('devolver antes de la factura', () => {
  it('quita la deuda por tramos y cierra al centavo: 29.76, 29.76 y 29.77', () => {
    const plan = devolver([10_000n, 10_000n, 10_000n]);

    expect(plan.renglones.map((r) => r.montoDeNota)).toEqual([2_976n, 2_976n, 2_977n]);
    expect(plan.renglones.map((r) => r.movimientoDeOrigenId)).toEqual(['m1', 'm1', 'm1']);
    expect(plan).toMatchObject({ clase: 'devolucion_por_facturar', bodegaId: 'b1', documentoRelacionadoId: 'e1' });
  });

  it('el último tramo toma lo que falte de lo ya devuelto', () => {
    expect(costoDelTramo(saldo({ devuelta: 20_000n, costoQuitado: 5_952n }), 10_000n)).toBe(2_977n);
  });

  it('no devuelve más de lo que queda por facturar ni antes de la entrada', () => {
    expect(() => devolver([20_000n], { saldo: saldo({ devuelta: 20_000n }) })).toThrow(DevolucionMayorQueLoPorFacturar);
    expect(() => devolver([20_000n, 20_000n])).toThrow(DevolucionMayorQueLoPorFacturar);
    expect(() => devolver([10_000n], { fecha: '2026-12-09' })).toThrow(DevolucionAntesDeLaEntrada);
  });
});

describe('situación y vale de una entrada', () => {
  it('sale del estado, de si ya entró y de lo pendiente', () => {
    expect(situacionDe({ estado: 'vigente', porFacturar: [] })).toBe('falta_el_precio');
    expect(situacionDe({ estado: 'vigente', porFacturar: [0n, 5n] })).toBe('por_facturar');
    expect(situacionDe({ estado: 'vigente', porFacturar: [0n] })).toBe('devuelta');
    expect(situacionDe({ estado: 'anulado', porFacturar: [5n] })).toBe('anulada');
  });

  it('el vale se guarda sin espacios sobrantes', () => {
    expect(numeroDeValeNormalizado('  A   123 ')).toBe('A 123');
    expect(numeroDeValeNormalizado('   ')).toBeNull();
  });
});
