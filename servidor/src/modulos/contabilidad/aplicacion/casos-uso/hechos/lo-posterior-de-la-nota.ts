import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type { EventoParaRegla, OrigenDePartida } from '../../../dominio/hechos/plan-de-hecho.js';
import { corrigeSinCambioContable } from '../../../dominio/hechos/reglas/bancos-movimientos.js';
import type { Partida } from '../../../dominio/partida.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

const CORRECCION = 'bancos.movimiento_corregido';

/** Lo que cambia o quita una nota: deja sin valor lo que decía una corrección anterior. */
const REEMPLAZAN = [CORRECCION, 'bancos.movimiento_anulado', 'bancos.movimiento_eliminado'] as const;

/** Una corrección solo reemplaza si cambió algo contable; su estado `sin_partida` no lo dice. */
const reemplaza = (evento: EventoParaRegla): boolean =>
  evento.nombre !== CORRECCION || !corrigeSinCambioContable(evento);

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
  return posibles.some(
    ({ evento, estado }) => (evento.numero ?? 0) > numero && RESUELTOS.includes(estado) && reemplaza(evento),
  );
}

/** La partida de la nota como la dejó este mismo evento, que sigue vigente al regenerar otro mes. */
export function esLaNotaNuevaDe(partida: Partida, eventoId: string): boolean {
  const { deLoRecogido, hechoEventoId } = partida.instantanea();
  return !deLoRecogido && hechoEventoId === eventoId;
}
