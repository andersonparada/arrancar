import { aCantidad, aEntero, dividir, deCantidad } from './decimales.js';

export interface CantidadDeIngrediente {
  /** Neta, por cada vez, en la unidad de la receta. */
  cantidad: string;
  veces: number;
  mermaPorcentaje: string;
}

export interface Tanda {
  /** Para cuántos se prepara, en la unidad del rendimiento. */
  preparada: string;
  rendimiento: string;
}

/**
 * Cuánto sale de la bodega: `neta × veces × preparada ÷ rendimiento ÷ (1 − merma)`, redondeado una sola vez a 4
 * decimales en la unidad de la receta.
 */
export function cantidadQueSale(ingrediente: CantidadDeIngrediente, tanda: Tanda): string {
  const sinMerma = 10_000n - aEntero(ingrediente.mermaPorcentaje, 2);
  const dividendo = aCantidad(ingrediente.cantidad) * BigInt(ingrediente.veces) * aCantidad(tanda.preparada) * 10_000n;
  return deCantidad(dividir(dividendo, aCantidad(tanda.rendimiento) * sinMerma));
}

/** Lo que de un gasto de la tanda (sueldos, gas) toca a lo preparado. */
export function proporcionDeLaTanda(montoCentavos: bigint, tanda: Tanda): bigint {
  return dividir(montoCentavos * aCantidad(tanda.preparada), aCantidad(tanda.rendimiento));
}
