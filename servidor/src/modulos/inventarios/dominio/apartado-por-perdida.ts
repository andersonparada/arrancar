import { verificarCantidadesPorClave, type MovimientoDeCantidad } from './costeo/cantidades-por-clave.js';
import { ExistenciaNegativa } from './costeo/errores.js';
import { CantidadApartadaPorPerdida } from './errores-de-perdida.js';

/** Se le dice a quien rechaza una pérdida de producción: la mercadería vuelve a contar. */
export const AVISO_AL_RECHAZAR_UNA_PERDIDA =
  'Esta cantidad vuelve a contar como existente. Si de verdad se perdió, anule el lote y anótelo de nuevo.';

/** Lo que aparta una línea de una pérdida de producción que espera aprobación. */
export interface CantidadApartada {
  ajusteId: string;
  bodegaId: string;
  articuloId: string;
  loteId: string | null;
  fecha: string;
  /** Diezmilésimas de la unidad base, en positivo. */
  cantidad: bigint;
}

/** Como una salida al final de su día: nadie puede usar esa cantidad desde esa fecha. */
export const salidaVirtual = (apartada: CantidadApartada): MovimientoDeCantidad => ({
  id: `apartado:${apartada.ajusteId}`,
  fecha: apartada.fecha,
  secuencia: Number.MAX_SAFE_INTEGER,
  tipo: 'salida',
  clave: `${apartada.bodegaId}|${apartada.loteId ?? ''}`,
  cantidad: apartada.cantidad,
});

export interface RevisionDeExistencia {
  articuloId: string;
  movimientos: readonly MovimientoDeCantidad[];
  /** Las del artículo que esperan aprobación. */
  apartadas: readonly CantidadApartada[];
  /** La pérdida que se está anotando: si no alcanza ni para ella, es existencia negativa. */
  porAnotar?: string;
}

/**
 * La existencia de cada bodega y lote no queda negativa en ninguna fecha, ni contando con lo apartado.
 * @throws ExistenciaNegativa si no alcanza por los movimientos mismos.
 * @throws CantidadApartadaPorPerdida si solo falta por lo apartado.
 */
export function exigirExistencia({ articuloId, movimientos, apartadas, porAnotar }: RevisionDeExistencia): void {
  const propias = apartadas.filter((a) => a.ajusteId === porAnotar).map(salidaVirtual);
  const base = [...movimientos, ...propias];
  try {
    verificarCantidadesPorClave(base);
  } catch (error) {
    throw error instanceof ExistenciaNegativa ? error.paraElArticulo(articuloId) : error;
  }
  const otras = apartadas.filter((a) => a.ajusteId !== porAnotar).map(salidaVirtual);
  if (otras.length === 0) return;
  try {
    verificarCantidadesPorClave([...base, ...otras]);
  } catch (error) {
    throw error instanceof ExistenciaNegativa ? new CantidadApartadaPorPerdida(articuloId) : error;
  }
}
