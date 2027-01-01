import { aDiezmilesimas, deDiezmilesimas } from './cantidades.js';
import type { LineaDeReporte } from './reportes/linea-de-reporte.js';

export interface PedidoPorLlegar {
  articuloId: string;
  /** La unidad en que se pidió; nula es la del producto. Quien consuma convierte. */
  unidadId: string | null;
  cantidad: string;
}

/** Lo pedido que aún no llega, sumado por producto y unidad. Lo que no es del catálogo no entra. */
export function pedidoPorLlegar(lineas: readonly LineaDeReporte[]): PedidoPorLlegar[] {
  const sumas = new Map<string, { articuloId: string; unidadId: string | null; cantidad: bigint }>();
  for (const { articuloId, unidadId, pendiente } of lineas) {
    const cantidad = aDiezmilesimas(pendiente);
    if (articuloId === null || cantidad <= 0n) continue;
    const llave = `${articuloId}:${unidadId ?? ''}`;
    sumas.set(llave, { articuloId, unidadId, cantidad: (sumas.get(llave)?.cantidad ?? 0n) + cantidad });
  }
  return [...sumas.values()].map((suma) => ({ ...suma, cantidad: deDiezmilesimas(suma.cantidad) }));
}
