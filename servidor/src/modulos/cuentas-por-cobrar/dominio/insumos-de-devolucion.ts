import type { LineaPedida, LineaVendida, SalidaDeUnaLinea } from './devolucion-de-venta.js';
import { DevolucionDeVentaInvalida, FaltaElDestinoDeLoHecho } from './errores-de-devolucion-de-venta.js';

/**
 * Qué pasó con lo que se hace al momento y se devuelve (`PRODUCCION.md` §8.3). Solo lo no preparado y lo perdido
 * regresan sus insumos al kardex; lo consumido devuelve solo el dinero.
 */
export const DESTINOS_DE_LO_HECHO = ['no_preparado', 'perdido', 'consumido'] as const;
export type DestinoDeLoHecho = (typeof DESTINOS_DE_LO_HECHO)[number];

/** Lo que vuelve al kardex de una salida de ingredientes, en diezmilésimas de la unidad base. */
export interface InsumoPorDevolver {
  movimientoDeSalidaId: string;
  articuloId: string;
  cantidadBase: number;
}

const dividir = (a: bigint, b: bigint): number => Number((a * 2n + b) / (b * 2n));

/** La parte acumulada menos lo ya devuelto: la última devolución cierra sin diezmilésimas sueltas. */
function parteDe(salida: SalidaDeUnaLinea, acumulado: number, vendida: number): InsumoPorDevolver[] {
  const meta = dividir(BigInt(salida.cantidad) * BigInt(acumulado), BigInt(vendida));
  const cantidadBase = Math.min(meta, salida.cantidad) - salida.devuelta;
  if (cantidadBase <= 0) return [];
  return [{ movimientoDeSalidaId: salida.movimientoId, articuloId: salida.articuloId!, cantidadBase }];
}

/**
 * El destino de lo devuelto y los insumos que regresan, en proporción a lo que vuelve.
 * @throws FaltaElDestinoDeLoHecho
 */
export function loHechoQueVuelve(
  linea: LineaVendida,
  { destinoDeReceta }: LineaPedida,
  cantidad: number,
): { destinoDeReceta: DestinoDeLoHecho; insumos: InsumoPorDevolver[] } {
  if (!destinoDeReceta) {
    throw new FaltaElDestinoDeLoHecho(
      `Diga qué pasó con «${linea.descripcion}»: no se había preparado, se preparó y se perdió, o el cliente lo consumió.`,
    );
  }
  if (destinoDeReceta === 'consumido') return { destinoDeReceta, insumos: [] };
  const acumulado = (linea.devueltaSinConsumir ?? 0) + cantidad;
  return { destinoDeReceta, insumos: linea.salidas.flatMap((salida) => parteDe(salida, acumulado, linea.cantidad)) };
}

/** Solo lo hecho al momento que ya salió del kardex lleva destino. @throws DevolucionDeVentaInvalida */
export function exigirDestinoSoloEnLoHecho(linea: LineaVendida, pedida: LineaPedida): void {
  if (pedida.destinoDeReceta && linea.descarga !== 'receta') {
    throw new DevolucionDeVentaInvalida(`«${linea.descripcion}» no se hace al momento de venderlo.`);
  }
}
