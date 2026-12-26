import { renglonesDeLinea, type LineaPorDescargar } from '../../../dominio/descarga-de-venta.js';
import type { SolicitudDeEntrega } from '../../dto/venta.dto.js';
import type { PedidoPorEntregar } from '../../puertos/puertos-de-pedidos.js';
import type { LoteParaGuardar } from '../../puertos/puertos-de-ventas.js';

/** Los lotes que se eligen al entregar, por línea del pedido; sin cantidad, el lote lleva toda la línea. */
export type LotesDeEntrega = Pick<SolicitudDeEntrega, 'lotes' | 'lotesPorRegistrar'>;

/** Las líneas del pedido con los lotes que se entregan de cada una: un renglón por lote. */
export function lineasDeLaEntrega(
  { lineas }: Pick<PedidoPorEntregar, 'lineas'>,
  { lotes, lotesPorRegistrar = [] }: LotesDeEntrega,
): LineaPorDescargar[] {
  return lineas.flatMap((linea) => {
    const tomas = lotes
      .filter((lote) => lote.lineaId === linea.id)
      .map(({ loteId, cantidad }) => ({ loteId, cantidad: cantidad ?? linea.cantidad }));
    const lotePorRegistrar = lotesPorRegistrar.includes(linea.id);
    return renglonesDeLinea({ ...linea, lotes: tomas, lotePorRegistrar }, linea.id);
  });
}

/** Los lotes elegidos, para guardarlos con la venta aunque quede por descargar. */
export const lotesDeLaEntrega = (renglones: readonly LineaPorDescargar[]): LoteParaGuardar[] =>
  renglones.flatMap(({ lineaId, loteId, cantidad }) => (loteId ? [{ lineaId: lineaId!, loteId, cantidad }] : []));
