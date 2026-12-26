import type { LineaPorDescargar as Renglon } from '../../../dominio/descarga-de-venta.js';
import { renglonesPorLote, type TomaDeLote } from '../../../dominio/lotes-vencidos.js';
import type { LineaPorDescargar } from '../../dto/por-descargar.dto.js';

/** La línea pendiente como la ve la descarga: un renglón por cada lote del que sale. */
export function renglonesDeLaPendiente(linea: LineaPorDescargar, lotes: readonly TomaDeLote[]): Renglon[] {
  const { articuloId, descripcion, total, lineaId } = linea;
  return renglonesPorLote(linea.cantidad, lotes).map((renglon) => ({
    ...renglon,
    ...{ orden: 1, descarga: 'existencia' as const, articuloId, descripcion, total, lineaId },
  }));
}
