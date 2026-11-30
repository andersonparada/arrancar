import { describe, expect, it } from 'vitest';
import { costoDeLaCorreccion, exigirCorreccionValida, type SalidaCorregible } from './correccion-de-salida.js';
import {
  ErrorDeRegistroDeObra,
  ErrorDeRegistroEnMesAbierto,
  ErrorDeRegistroMayorQueLaSalida,
  ErrorDeRegistroSinSalida,
} from './errores-de-ajuste.js';

/** Salieron 100 lb que costaron Q250.00. */
const salida = (cambios: Partial<SalidaCorregible> = {}): SalidaCorregible => ({
  movimientoId: 'm1',
  documentoId: 'd1',
  claseDelDocumento: 'salida_por_consumo',
  articuloId: 'a1',
  loteId: null,
  bodegaId: 'b1',
  fecha: '2026-08-10',
  vigente: true,
  cantidad: 1_000_000n,
  costoTotal: 25_000n,
  yaCorregido: 0n,
  destino: 'gasto',
  conceptoDeGastoId: 'c1',
  localidadId: null,
  departamentoId: null,
  activoFijoId: null,
  ...cambios,
});

const pedida = (
  cantidad: bigint,
  cambios: { articuloId?: string; loteId?: string | null; bodegaId?: string } = {},
) => ({
  articuloId: 'a1',
  loteId: null,
  bodegaId: 'b1',
  cantidad,
  ...cambios,
});

const revisar = (origen: SalidaCorregible | null, cantidad = 900_000n, cerrado = true) =>
  exigirCorreccionValida({ salida: origen, pedida: pedida(cantidad), salidaEnMesCerrado: cerrado });

describe('exigirCorreccionValida', () => {
  it('acepta corregir parte de una salida vigente de un mes cerrado', () => {
    expect(revisar(salida()).movimientoId).toBe('m1');
  });

  it('rechaza una salida que no existe, está anulada o es de otro artículo o lote', () => {
    expect(() => revisar(null)).toThrow(ErrorDeRegistroSinSalida);
    expect(() => revisar(salida({ vigente: false }))).toThrow(ErrorDeRegistroSinSalida);
    expect(() => revisar(salida({ articuloId: 'a2' }))).toThrow(ErrorDeRegistroSinSalida);
    expect(() => revisar(salida({ loteId: 'l1' }))).toThrow(ErrorDeRegistroSinSalida);
    expect(() => revisar(salida({ bodegaId: 'b2' }))).toThrow(ErrorDeRegistroSinSalida);
  });

  it('solo corrige salidas por consumo, salidas especiales y faltantes, no una devolución a proveedor', () => {
    expect(revisar(salida({ claseDelDocumento: 'salida_especial' })).movimientoId).toBe('m1');
    expect(revisar(salida({ claseDelDocumento: 'ajuste' })).movimientoId).toBe('m1');
    expect(() => revisar(salida({ claseDelDocumento: 'devolucion_a_proveedor' }))).toThrow(ErrorDeRegistroSinSalida);
  });

  it('no corrige una salida a obra o uso propio (INV-A16 a)', () => {
    const obra = salida({ destino: 'obra_de_activo_fijo', activoFijoId: 'af1' });

    expect(() => revisar(obra)).toThrow(ErrorDeRegistroDeObra);
  });

  it('solo corrige una salida de un mes cerrado (VC-3): en un mes abierto se anula y se registra bien', () => {
    expect(() => revisar(salida(), 900_000n, false)).toThrow(ErrorDeRegistroEnMesAbierto);
  });

  it('no pasa de lo que salió menos lo ya corregido', () => {
    expect(() => revisar(salida(), 1_000_001n)).toThrow(ErrorDeRegistroMayorQueLaSalida);
    expect(() => revisar(salida({ yaCorregido: 300_000n }), 700_001n)).toThrow(ErrorDeRegistroMayorQueLaSalida);
    expect(revisar(salida({ yaCorregido: 300_000n }), 700_000n).movimientoId).toBe('m1');
  });

  it('dice cuánto queda por corregir', () => {
    expect(() => revisar(salida({ yaCorregido: 300_000n }), 800_000n)).toThrow(/70\.0000/);
  });
});

describe('costoDeLaCorreccion', () => {
  it('entra al costo de la salida, en proporción a lo que se devuelve', () => {
    expect(costoDeLaCorreccion(salida(), 900_000n)).toBe(22_500n);
    expect(costoDeLaCorreccion(salida(), 1_000_000n)).toBe(25_000n);
  });

  it('redondea al centavo más cercano', () => {
    expect(costoDeLaCorreccion(salida({ cantidad: 30_000n, costoTotal: 1_000n }), 10_000n)).toBe(333n);
  });
});
