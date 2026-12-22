import type { DescuentoCambiado } from '../../aplicacion/puertos/puertos-de-descuentos.js';

/** Lo que devuelven las funciones de la base que terminan o reabren descuentos. */
export interface FilaDeCambio extends Record<string, unknown> {
  descuento_id: string;
  anterior: unknown;
}

export const descuentoCambiadoDe = (fila: FilaDeCambio): DescuentoCambiado => ({
  id: fila.descuento_id,
  anterior: fila.anterior,
});
