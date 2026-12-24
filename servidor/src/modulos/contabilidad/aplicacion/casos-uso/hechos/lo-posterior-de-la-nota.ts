import type { EstadoDeHecho } from '../../../dominio/hechos/estado-de-hecho.js';
import type { EventoParaRegla, OrigenDePartida } from '../../../dominio/hechos/plan-de-hecho.js';
import {
  corrigeSinCambioContable,
  EVENTO_DE_RECLASIFICACION,
} from '../../../dominio/hechos/reglas/bancos-movimientos.js';
import type { Partida } from '../../../dominio/partida.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

const CORRECCION = 'bancos.movimiento_corregido';

/** Lo que cambia o quita una nota: deja sin valor lo que decía una corrección anterior. */
const REEMPLAZAN = [CORRECCION, 'bancos.movimiento_anulado', 'bancos.movimiento_eliminado'] as const;

/** Una corrección solo reemplaza si cambió algo contable; su estado `sin_partida` no lo dice. */
const reemplaza = (evento: EventoParaRegla): boolean =>
  evento.nombre !== CORRECCION || !corrigeSinCambioContable(evento);

/** Los que aún esperan se procesan después y corrigen ellos mismos lo que se asiente ahora. */
const RESUELTOS: readonly (EstadoDeHecho | null)[] = ['contabilizado', 'sin_partida', 'anterior_al_inicio'];

const reemplazaA = ({ evento, estado }: EventoConEstado, numero: number): boolean =>
  REEMPLAZAN.some((nombre) => nombre === evento.nombre) &&
  (evento.numero ?? 0) > numero &&
  RESUELTOS.includes(estado) &&
  reemplaza(evento);

/**
 * Al reprocesar una corrección o un cambio de concepto viejo (también al rearmar o regenerar): si una corrección o una
 * baja que llegó después ya quedó resuelta, la nota no está como él la dejó. Se mira el registro de eventos y no solo las
 * partidas: lo eliminado no deja ninguna.
 */
export async function reemplazadaDespues(
  { pendientes }: Pick<DependenciasDeHechos, 'pendientes'>,
  { numero }: Pick<EventoParaRegla, 'numero'>,
  { documentoId }: OrigenDePartida,
): Promise<boolean> {
  if (numero === undefined) return false;
  const posibles = await pendientes.conDato(REEMPLAZAN, { llave: 'movimientoId', valor: documentoId });
  return posibles.some((posterior) => reemplazaA(posterior, numero));
}

/** Los que dicen con qué conceptos queda la nota: cada cambio parte de cómo la dejó el anterior. */
const DEJAN_CONCEPTOS: readonly string[] = [EVENTO_DE_RECLASIFICACION, CORRECCION];

const SIN_CONTABILIZAR: readonly (EstadoDeHecho | null)[] = [null, 'pendiente', 'con_error'];

/** Los que llegaron antes que el evento; sin su orden de llegada (en línea), todos los demás. */
function anterioresA(todos: EventoConEstado[], { id, numero }: Pick<EventoParaRegla, 'id' | 'numero'>) {
  if (numero !== undefined) return todos.filter(({ evento }) => evento.id !== id && (evento.numero ?? 0) < numero);
  const posicion = todos.findIndex(({ evento }) => evento.id === id);
  return posicion === -1 ? todos : todos.slice(0, posicion);
}

/**
 * El cambio de concepto o la corrección anterior de la nota que sigue sin contabilizar y aún vale: no cuentan las
 * correcciones que no cambian nada contable ni lo que algo posterior ya reemplazó. Con `desde`, solo los que llegaron
 * después de ese orden.
 */
export async function anteriorPorContabilizar(
  { pendientes }: Pick<DependenciasDeHechos, 'pendientes'>,
  actual: Pick<EventoParaRegla, 'id' | 'numero'>,
  { documentoId, desde = 0 }: Pick<OrigenDePartida, 'documentoId'> & { desde?: number },
): Promise<EventoParaRegla | undefined> {
  const nombres = [EVENTO_DE_RECLASIFICACION, ...REEMPLAZAN];
  const todos = await pendientes.conDato(nombres, { llave: 'movimientoId', valor: documentoId });
  return anterioresA(todos, actual).find(
    ({ evento, estado }) =>
      (evento.numero ?? 0) >= desde &&
      SIN_CONTABILIZAR.includes(estado) &&
      DEJAN_CONCEPTOS.includes(evento.nombre) &&
      reemplaza(evento) &&
      !todos.some((posterior) => reemplazaA(posterior, evento.numero ?? 0)),
  )?.evento;
}

/** La partida de la nota como la dejó este mismo evento, que sigue vigente al regenerar otro mes. */
export function esLaNotaNuevaDe(partida: Partida, eventoId: string): boolean {
  const { deLoRecogido, hechoEventoId } = partida.instantanea();
  return !deLoRecogido && hechoEventoId === eventoId;
}
