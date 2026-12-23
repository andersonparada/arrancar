import { HistoriaDeLaLinea } from '../../../dominio/hechos/historia-de-la-linea.js';
import type { LineaPlanificada, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { lineasRepartidas } from '../../../dominio/hechos/reglas/activos-fijos-gasto.js';
import type { HistoriaPedida } from '../../../dominio/hechos/salidas-de-la-puente.js';
import type { LectorDeHistoria } from './lector-de-historia.js';
import type { Hecho } from './salida-resuelta.js';

export const esDeGasto = ({ rol, alternativa }: LineaPlanificada): boolean =>
  (alternativa ?? { rol }).rol === 'gasto_por_concepto';

interface Pedido {
  plan: PartidaPlanificada;
  historia: HistoriaPedida;
  hecho: Hecho;
  /** El año en que queda la partida y el de la compra, que es anterior. */
  ejercicio: number;
  ejercicioDeLaCompra: number;
}

/**
 * Las líneas de resultados y de ajustes de lo que sale de la puente en un año posterior al de su compra o nota, según lo
 * que esa línea ya movió en resultados y en ajustes (CT-ORI-g, «Otro ejercicio»).
 */
export async function lineasPorHistoria(lector: LectorDeHistoria, pedido: Pedido): Promise<LineaPlanificada[]> {
  const { plan, historia: pedida, hecho, ejercicio, ejercicioDeLaCompra } = pedido;
  const consulta = { lineaId: pedida.lineaId, hasta: hecho.evento, compraRecogida: false };
  const compra = { ejercicio: ejercicioDeLaCompra, esNota: pedida.esNota };
  const historia = HistoriaDeLaLinea.de(compra, await lector.movimientos(consulta));
  const reparto = historia.repartir({ ejercicio, montoCentavos: pedida.montoCentavos });
  return lineasRepartidas(pedida, reparto, plan.lineas.find(esDeGasto)?.llave ?? null);
}
