import type {
  CancelacionPlanificada,
  ContextoDeReglas,
  PartidaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { EventosPorProcesar } from '../../puertos/puertos-de-hechos.js';

interface Cancelado {
  plan: CancelacionPlanificada;
  contexto: ContextoDeReglas;
  /** Cuántas partidas se anularon o reversaron. */
  deshechas: number;
}

/**
 * La partida que la cancelación pide cuando no hubo nada que deshacer y el alta quedó `anterior_al_inicio`; `null` en lo
 * demás (también si la propia cancelación es anterior al inicio: la apertura ya la recoge).
 * @throws el pendiente de la regla, si lo que recogió la apertura lo tiene que revisar el contador.
 */
export async function partidaPorLaApertura(
  pendientes: EventosPorProcesar,
  { plan, contexto, deshechas }: Cancelado,
): Promise<PartidaPlanificada | null> {
  const regla = plan.siLoRecogioLaApertura;
  if (!regla || deshechas > 0 || plan.fechaDelHecho < contexto.fechaDeInicio) return null;
  const altas = await pendientes.conDato([regla.alta.evento], regla.alta);
  if (!altas.some(({ estado }) => estado === 'anterior_al_inicio')) return null;
  if ('porRevisar' in regla.salida) throw regla.salida.porRevisar();
  return regla.salida.partida;
}
