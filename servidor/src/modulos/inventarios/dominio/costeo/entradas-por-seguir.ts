import type { MovimientoDeCosto } from './tipos.js';

/** Las entradas cuyo factor hay que llevar: las que reciben un reparto o una devolución antes de su factura. */
export function entradasPorSeguir(movimientos: readonly MovimientoDeCosto[]): string[] {
  const ids = movimientos.flatMap(({ reparto, devolucion }) => [
    ...(reparto ? [reparto.entradaId] : []),
    ...(devolucion?.sinFactura ? [devolucion.entradaId] : []),
  ]);
  return [...new Set(ids)];
}
