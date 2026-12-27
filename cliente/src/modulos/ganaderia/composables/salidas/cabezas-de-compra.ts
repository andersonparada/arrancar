import { datosDeLineasDeLote, totalDeLineas, type LineaDeLote } from '../cabezas/lineas-de-lote';
import { textoDeCabezas } from '../cabezas/lotes-por-cabezas';

/** La parte de una compra que entra como cabezas a lotes: no lleva animales ni peso por animal. */
export const cabezasQueEntran = (lineas: LineaDeLote[]) => ({
  animales: [],
  lineasDeLote: datosDeLineasDeLote(lineas).map((linea) => ({ ...linea, pesoTotalKg: null })),
});

export const resumenDeCabezasCompradas = (lineas: LineaDeLote[], vendedor: string): string =>
  `Entran a sus lotes ${textoDeCabezas(totalDeLineas(lineas))} compradas a ${vendedor}.`;
