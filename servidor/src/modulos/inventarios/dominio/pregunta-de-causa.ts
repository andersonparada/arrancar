import { sumarMesesConElDia } from './fechas.js';
import { esCompraAnterior, type LineaDeCompra } from './linea-de-compra.js';

/** Lo que la ventana de descarte hace con la causa de una línea (INV-5d). La pantalla no calcula el plazo. */
export type PreguntaDeCausa = 'no_se_ofrece' | 'obligatoria' | 'opcional' | 'opcional_fuera_de_plazo';

/** El plazo de la compra posterior: desde el inicio de la empresa, los meses configurados. */
export interface PlazoDeSaldoInicial {
  fechaDeInicio: string;
  meses: number;
}

export interface ContextoDeLaPregunta {
  fechaDeInicio: string | null;
  meses: number;
  haySaldosIniciales: boolean;
}

/** El último día del plazo cuenta; con 0 meses toda compra queda fuera, también la del día del inicio. */
export const estaFueraDePlazo = (fechaEmision: string, { fechaDeInicio, meses }: PlazoDeSaldoInicial): boolean =>
  meses === 0 || fechaEmision > sumarMesesConElDia(fechaDeInicio, meses);

/**
 * Qué se pregunta al descartar: en una compra anterior al inicio, la causa; en una posterior, solo si la empresa cargó
 * saldos iniciales de inventario (una casilla, tras un enlace pasado el plazo). Una línea sin marca no la lleva.
 */
export function preguntaDeCausa(
  linea: Pick<LineaDeCompra, 'esInventario' | 'fechaEmision'>,
  { fechaDeInicio, meses, haySaldosIniciales }: ContextoDeLaPregunta,
): PreguntaDeCausa {
  if (!linea.esInventario || fechaDeInicio === null) return 'no_se_ofrece';
  if (esCompraAnterior(linea, fechaDeInicio)) return 'obligatoria';
  if (!haySaldosIniciales) return 'no_se_ofrece';
  return estaFueraDePlazo(linea.fechaEmision, { fechaDeInicio, meses }) ? 'opcional_fuera_de_plazo' : 'opcional';
}
