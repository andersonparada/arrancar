import { describe, expect, it } from 'vitest';
import { LoteFueraDeLaVista } from './errores-de-movimientos.js';
import type { PropiedadesDeMovimiento } from './movimiento-de-lote.js';
import { exigirCabezasALaVista, exigirParesCompletos, exigirTrasladoCompleto } from './pares-de-movimientos.js';

const fila = (tipo: string, parId: string | null, cabezas = 10) =>
  ({ tipo, parId, cabezas }) as PropiedadesDeMovimiento;
const salida = fila('traslado_salida', 'p1');
const entrada = fila('traslado_entrada', 'p1');

describe('pares de movimientos', () => {
  it('acepta los pares completos y lo que no lleva par', () => {
    expect(() => exigirParesCompletos([salida, entrada, fila('alta_inicial', null)])).not.toThrow();
    expect(() => exigirTrasladoCompleto([salida, entrada], 10)).not.toThrow();
  });

  it('rechaza el documento del que no se ven todas sus cabezas', () => {
    expect(() => exigirCabezasALaVista([salida, entrada], 20)).not.toThrow();
    expect(() => exigirCabezasALaVista([salida], 20)).toThrow(LoteFueraDeLaVista);
    expect(() => exigirCabezasALaVista([], 20)).toThrow(LoteFueraDeLaVista);
  });

  it('rechaza una sola fila del par', () => {
    expect(() => exigirParesCompletos([salida])).toThrow(LoteFueraDeLaVista);
    expect(() => exigirParesCompletos([entrada])).toThrow(LoteFueraDeLaVista);
  });

  it('rechaza el traslado al que le falta un par entero', () => {
    expect(() => exigirTrasladoCompleto([salida, entrada], 25)).toThrow(LoteFueraDeLaVista);
  });
});
