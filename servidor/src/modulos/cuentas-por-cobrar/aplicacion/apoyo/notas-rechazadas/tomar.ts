import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DecisionNoAdmitida, type OrigenDeNotaRechazada } from '../../../dominio/nota-rechazada-por-la-sat.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import { exigirQuienVende } from '../ventas/exigir-quien-vende.js';
import type { DependenciasDeNotasRechazadas } from './dependencias.js';

export interface PedidoSobreNotaRechazada {
  ventaId: string;
  id: string;
  /** El de la ruta: cada origen se atiende con su permiso. */
  origen: OrigenDeNotaRechazada;
}

/**
 * La venta tomada y su nota rechazada. Soporte no decide: es el rastro de quien responde por la venta.
 * @throws RecursoNoEncontrado o DecisionNoAdmitida si la venta ya está anulada.
 */
export async function tomarNotaRechazada(
  { modulos, ventas, rechazadas }: DependenciasDeNotasRechazadas,
  operador: Operador,
  { ventaId, id, origen }: PedidoSobreNotaRechazada,
): Promise<{ venta: VentaPorDevolver; nota: NotaRechazadaGuardada }> {
  exigirQuienVende(operador);
  const venta = (await modulos.estanActivos(operador)) ? await ventas.bloquearVenta(ventaId) : null;
  if (!venta) throw new RecursoNoEncontrado('La venta');
  const nota = (await rechazadas.deLaVenta(ventaId)).find((una) => una.id === id && una.origen === origen);
  if (!nota) throw new RecursoNoEncontrado('La nota rechazada');
  if (venta.estado !== 'vigente') throw new DecisionNoAdmitida();
  return { venta, nota };
}
