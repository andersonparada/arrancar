import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { EntradasDeOrigenInvalidas } from '../../../dominio/errores-de-venta.js';
import type { ConsultasDeProduccion, EntradaDeProduccionDeOrigen } from '../../puertos/consultas-de-produccion.js';

/** Lo que dice de qué entradas habla una orden sobre lo producido por un módulo. */
export interface PedidoDeEntradasDeOrigen {
  modulo: string;
  origenDeLasEntradas: string[];
  entradas: string[];
}

/** Las partes que manda el origen, por movimiento. */
export function partesPorEntrada(
  partes: ReadonlyArray<{ movimientoDeEntradaId: string; montoCentavos: number }>,
): Map<string, bigint> {
  const porEntrada = new Map<string, bigint>();
  for (const { movimientoDeEntradaId, montoCentavos } of partes) {
    if (!Number.isSafeInteger(montoCentavos) || porEntrada.has(movimientoDeEntradaId))
      throw new DocumentoInvalido('Las partes del ajuste van en centavos enteros y sin repetir la entrada.');
    porEntrada.set(movimientoDeEntradaId, BigInt(montoCentavos));
  }
  return porEntrada;
}

/**
 * Las entradas de los documentos pedidos (falla cerrada, S-7).
 * @throws EntradasDeOrigenInvalidas si falta alguno o alguno no es de este origen.
 */
export async function entradasDeOrigen(
  produccion: ConsultasDeProduccion,
  pedido: PedidoDeEntradasDeOrigen,
): Promise<EntradaDeProduccionDeOrigen[]> {
  const ids = [...new Set(pedido.entradas)];
  const entradas = await produccion.entradasDeProduccion(ids);
  const vistos = new Set(entradas.map((entrada) => entrada.documentoId));
  const origenes = new Set(pedido.origenDeLasEntradas);
  const todasValidas = entradas.every((e) => e.moduloDeOrigen === pedido.modulo && origenes.has(e.documentoDeOrigenId));
  if (ids.length === 0 || vistos.size !== ids.length || !todasValidas) throw new EntradasDeOrigenInvalidas();
  return entradas;
}
