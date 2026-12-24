import { formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Partida } from '../servicios/partidas.api';

/**
 * Qué respalda la partida. La manual dice lo que se escribió; la automática no lleva referencia propia: la respalda el
 * registro que la originó, que su glosa nombra («Factura A-12», «Planilla 9-2027»).
 */
export function respaldoDeLaPartida(partida: Pick<Partida, 'tipo' | 'glosa' | 'referenciaDeRespaldo'>): string {
  if (partida.referenciaDeRespaldo) return partida.referenciaDeRespaldo;
  return partida.tipo === 'automatica' ? `Registro de origen: ${partida.glosa}` : formatearTexto(null);
}
