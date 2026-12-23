import type { LineaPorDescargar } from '../../../dominio/descarga-de-venta.js';
import type { PedidoPorEntregar } from '../../puertos/puertos-de-pedidos.js';
import type { LoteParaGuardar } from '../../puertos/puertos-de-ventas.js';

/** Las líneas del pedido con el lote que se entrega de cada una. */
export function lineasDeLaEntrega(
  { lineas }: Pick<PedidoPorEntregar, 'lineas'>,
  lotes: readonly { lineaId: string; loteId: string }[],
): (LineaPorDescargar & { id: string })[] {
  const elegidos = new Map(lotes.map((lote) => [lote.lineaId, lote.loteId]));
  return lineas.map((linea) => ({ ...linea, loteId: elegidos.get(linea.id) ?? null }));
}

/** El lote elegido de cada línea, para guardarlo con la venta aunque quede por descargar. */
export const lotesDeLaEntrega = (lineas: ReturnType<typeof lineasDeLaEntrega>): LoteParaGuardar[] =>
  lineas.flatMap(({ id, loteId, cantidad }) => (loteId ? [{ lineaId: id, loteId, cantidad }] : []));
