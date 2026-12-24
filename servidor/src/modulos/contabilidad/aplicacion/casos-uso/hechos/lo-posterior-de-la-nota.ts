import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type { EventoParaRegla, OrigenDePartida } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Lo que cambia o quita una nota: deja sin valor lo que decía una corrección anterior. */
const REEMPLAZAN = ['bancos.movimiento_corregido', 'bancos.movimiento_anulado', 'bancos.movimiento_eliminado'] as const;

/** Los que aún esperan se procesan después y corrigen ellos mismos lo que se asiente ahora. */
const RESUELTOS: readonly (EstadoDeHecho | null)[] = ['contabilizado', 'sin_partida', 'anterior_al_inicio'];

/**
 * Al reprocesar una corrección vieja (al rearmar o regenerar): si algo que llegó después ya quedó resuelto, la nota no
 * está como ella la dejó. Se mira el registro de eventos y no solo las partidas: lo eliminado no deja ninguna.
 */
export async function reemplazadaDespues(
  { pendientes }: Pick<DependenciasDeHechos, 'pendientes'>,
  { numero }: Pick<EventoParaRegla, 'numero'>,
  { documentoId }: OrigenDePartida,
): Promise<boolean> {
  if (numero === undefined) return false;
  const posibles = await pendientes.conDato(REEMPLAZAN, { llave: 'movimientoId', valor: documentoId });
  return posibles.some(({ evento, estado }) => (evento.numero ?? 0) > numero && RESUELTOS.includes(estado));
}

/** La partida de la nota como la dejó este mismo evento, que sigue vigente al regenerar otro mes. */
export function esLaNotaNuevaDe(partida: Partida, eventoId: string): boolean {
  const { deLoRecogido, hechoEventoId } = partida.instantanea();
  return !deLoRecogido && hechoEventoId === eventoId;
}
