import { describe, expect, it } from 'vitest';
import { LoteFueraDeLaVista } from './errores-de-movimientos.js';
import type { PropiedadesDeMovimiento } from './movimiento-de-lote.js';
import { exigirParesCompletos, exigirTrasladoCompleto } from './pares-de-movimientos.js';

const fila = (tipo: string, parId: string | null, cabezas = 10) =>
  ({ tipo, parId, cabezas }) as PropiedadesDeMovimiento;
const salida = fila('traslado_salida', 'p1');
const entrada = fila('traslado_entrada', 'p1');

describe('pares de movimientos', () => {
  it('acepta los pares completos y lo que no lleva par', () => {
    expect(() => exigirParesCompletos([salida, entrada, fila('alta_inicial', null)])).not.toThrow();
    expect(() => exigirTrasladoCompleto([salida, entrada], 10)).not.toThrow();
  });

  it('rechaza una sola fila del par', () => {
    expect(() => exigirParesCompletos([salida])).toThrow(LoteFueraDeLaVista);
    expect(() => exigirParesCompletos([entrada])).toThrow(LoteFueraDeLaVista);
  });

  it('rechaza el traslado al que le falta un par entero', () => {
    expect(() => exigirTrasladoCompleto([salida, entrada], 25)).toThrow(LoteFueraDeLaVista);
  });
});
