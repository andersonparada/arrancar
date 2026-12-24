import { describe, expect, it } from 'vitest';
import type { DocumentoPorCobrar } from './documento-por-cobrar.js';
import { exigirCargosTrasladables, vencimientoMasAntiguo } from './traslado-de-deuda.js';

const cargo = (id: string, cambios: Partial<DocumentoPorCobrar> = {}) =>
  ({
    id,
    origen: 'venta_de_control',
    tipo: 'comprobante_interno',
    estado: 'vigente',
    clienteId: 'c',
    totalCentavos: 500,
    vencimiento: '2026-04-10',
    serie: null,
    numero: id,
    ...cambios,
  }) as DocumentoPorCobrar;

const factura = { clienteId: 'c', clase: 'cargo' as const, totalCentavos: 1000 };

describe('traslado de la deuda a una factura (§6.4)', () => {
  it('acepta comprobantes vigentes del cliente que suman el total', () => {
    const cargos = [cargo('1'), cargo('2', { vencimiento: '2026-03-01' })];
    expect(() => exigirCargosTrasladables(factura, { pedidos: ['1', '2'], cargos })).not.toThrow();
    expect(vencimientoMasAntiguo(cargos)).toBe('2026-03-01');
  });

  it.each([
    ['fiscal', { origen: 'libro_de_ventas' }],
    ['de otro cliente', { clienteId: 'otro' }],
    ['ya sustituido', { estado: 'sustituido' }],
  ])('rechaza un cargo %s', (_caso, cambios) => {
    const cargos = [cargo('1'), cargo('2', cambios as Partial<DocumentoPorCobrar>)];
    expect(() => exigirCargosTrasladables(factura, { pedidos: ['1', '2'], cargos })).toThrow('comprobante vigente');
  });

  it('rechaza repetidos, faltantes y lo que no suma exacto', () => {
    const uno = [cargo('1')];
    expect(() => exigirCargosTrasladables(factura, { pedidos: ['1', '1'], cargos: uno })).toThrow('repite');
    expect(() => exigirCargosTrasladables(factura, { pedidos: ['1', '2'], cargos: uno })).toThrow('repite');
    expect(() => exigirCargosTrasladables(factura, { pedidos: ['1'], cargos: uno })).toThrow('exactamente');
  });
});
