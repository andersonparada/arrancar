import { describe, expect, it } from 'vitest';
import { planDeDevolucionDeVenta, type RenglonDeVentaDevuelto, type SalidaDevolvible } from './devolucion-de-venta.js';
import { DocumentoInvalido } from './errores-de-kardex.js';
import {
  DevolucionDeVentaAntesDeLaSalida,
  DevolucionDeVentaDeVariasBodegas,
  DevolucionDeVentaMayorQueLaSalida,
} from './errores-de-venta.js';
import { CLASES_CON_ORIGEN, TIPO_DE_MOVIMIENTO_POR_CLASE, tieneOrigen } from './documento.js';
import type { RenglonDePlan } from './plan-de-documento.js';
import { planDeSalidaPorVenta } from './salida-por-venta.js';

const MODULO = 'cuentas-por-cobrar';
const origen = { modulo: MODULO, documentoId: 'venta-1' };

const renglon = (cantidad: bigint, cambios: Partial<RenglonDePlan> = {}): RenglonDePlan => ({
  articuloId: 'a1',
  loteId: null,
  cantidad,
  cantidadEscrita: cantidad,
  unidadEscritaId: 'u1',
  costoTotal: 999n,
  ...cambios,
});

const salida = (cambios: Partial<SalidaDevolvible> = {}): SalidaDevolvible => ({
  movimientoId: 's1',
  articuloId: 'a1',
  bodegaId: 'b1',
  loteId: null,
  documentoId: 'doc-s1',
  fecha: '2026-09-10',
  cantidad: 10_0000n,
  devuelta: 0n,
  ...cambios,
});

const devuelto = (cantidad: bigint, cambios: Partial<SalidaDevolvible> = {}): RenglonDeVentaDevuelto => ({
  salida: salida(cambios),
  renglon: renglon(cantidad),
});

const devolucion = (renglones: RenglonDeVentaDevuelto[], fecha = '2026-09-12') =>
  planDeDevolucionDeVenta({ fecha, origen, observaciones: null, renglones });

describe('clases de venta', () => {
  it('la salida sale y la devolución entra, y las dos llevan origen', () => {
    expect(TIPO_DE_MOVIMIENTO_POR_CLASE.salida_por_venta).toBe('salida');
    expect(TIPO_DE_MOVIMIENTO_POR_CLASE.devolucion_de_venta).toBe('entrada');
    expect(CLASES_CON_ORIGEN).toEqual([
      'salida_por_venta',
      'devolucion_de_venta',
      'salida_a_produccion',
      'entrada_de_produccion',
      'correccion_de_produccion',
    ]);
    expect(tieneOrigen('salida_por_venta')).toBe(true);
    expect(tieneOrigen('salida_por_consumo')).toBe(false);
  });
});

describe('planDeSalidaPorVenta', () => {
  const plan = (renglones: RenglonDePlan[]) =>
    planDeSalidaPorVenta({ fecha: '2026-09-10', bodegaId: 'b1', observaciones: null, origen, renglones });

  it('lleva el origen, ningún destino y los renglones sin costo escrito (lo calcula el método)', () => {
    const resultado = plan([renglon(5_0000n)]);

    expect(resultado).toMatchObject({
      clase: 'salida_por_venta',
      bodegaId: 'b1',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: 'venta-1',
      destino: null,
      conceptoDeGastoId: null,
    });
    expect(resultado.renglones[0]!.costoTotal).toBe(0n);
  });

  it('rechaza una venta sin renglones y una cantidad que no es positiva', () => {
    expect(() => plan([])).toThrow(DocumentoInvalido);
    expect(() => plan([renglon(0n)])).toThrow(DocumentoInvalido);
  });

  it('exige el módulo de origen', () => {
    const sinModulo = () =>
      planDeSalidaPorVenta({
        fecha: '2026-09-10',
        bodegaId: 'b1',
        observaciones: null,
        origen: { modulo: ' ', documentoId: 'v' },
        renglones: [renglon(1_0000n)],
      });
    expect(sinModulo).toThrow(DocumentoInvalido);
  });
});

describe('planDeDevolucionDeVenta', () => {
  it('entra a la bodega de la salida, ligada a ella y con el costo en cero (lo sigue del costo de la salida)', () => {
    const plan = devolucion([devuelto(4_0000n)]);

    expect(plan).toMatchObject({
      clase: 'devolucion_de_venta',
      bodegaId: 'b1',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: 'venta-1',
    });
    expect(plan.renglones[0]).toMatchObject({ movimientoDeOrigenId: 's1', costoTotal: 0n });
  });

  it('no devuelve más de lo que salió, contando lo ya devuelto y los renglones repetidos', () => {
    expect(() => devolucion([devuelto(10_0001n)])).toThrow(DevolucionDeVentaMayorQueLaSalida);
    expect(() => devolucion([devuelto(6_0000n, { devuelta: 5_0000n })])).toThrow(DevolucionDeVentaMayorQueLaSalida);
    expect(() => devolucion([devuelto(6_0000n), devuelto(5_0000n)])).toThrow(DevolucionDeVentaMayorQueLaSalida);
  });

  it('permite devolver el resto de lo que queda', () => {
    expect(() => devolucion([devuelto(5_0000n, { devuelta: 5_0000n })])).not.toThrow();
  });

  it('no puede ser anterior a la venta, pero sí del mismo día', () => {
    expect(() => devolucion([devuelto(1_0000n)], '2026-09-09')).toThrow(DevolucionDeVentaAntesDeLaSalida);
    expect(() => devolucion([devuelto(1_0000n)], '2026-09-10')).not.toThrow();
  });

  it('entra a una sola bodega', () => {
    const dosBodegas = [devuelto(1_0000n), devuelto(1_0000n, { movimientoId: 's2', bodegaId: 'b2' })];
    expect(() => devolucion(dosBodegas)).toThrow(DevolucionDeVentaDeVariasBodegas);
  });

  it('rechaza una devolución sin renglones', () => {
    expect(() => devolucion([])).toThrow(DocumentoInvalido);
  });
});
