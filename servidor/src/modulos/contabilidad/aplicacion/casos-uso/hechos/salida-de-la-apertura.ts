import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import {
  type CancelacionPlanificada,
  type ContextoDeReglas,
  type PartidaPlanificada,
  type SiLoRecogioLaApertura,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { planDesdeElInicio } from '../../../dominio/hechos/plan-desde-el-inicio.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

type Dependencias = Pick<DependenciasDeHechos, 'pendientes' | 'catalogo'>;

interface Cancelado {
  plan: CancelacionPlanificada;
  contexto: ContextoDeReglas;
  /** El evento que cancela. */
  nombre: string;
  /** Cuántas partidas se anularon o reversaron. */
  deshechas: number;
}

/**
 * La partida que la cancelación pide cuando no hubo nada que deshacer y al alta la recogió la apertura; `null` en lo
 * demás (también si la propia cancelación es anterior al inicio: la apertura ya la recoge).
 * @throws el pendiente de la regla, si lo que recogió la apertura lo tiene que revisar el contador; AltaPorContabilizar
 *   si el alta está con error o no se puede evaluar.
 */
export async function partidaPorLaApertura(
  dependencias: Dependencias,
  cancelado: Cancelado,
): Promise<PartidaPlanificada | null> {
  const { plan, contexto, deshechas } = cancelado;
  const regla = plan.siLoRecogioLaApertura;
  if (!regla || deshechas > 0 || plan.fechaDelHecho < contexto.fechaDeInicio) return null;
  if (!(await recogioLaApertura(dependencias, regla.alta, cancelado))) return null;
  if ('porRevisar' in regla.salida) throw regla.salida.porRevisar();
  return regla.salida.partida;
}

/**
 * Lo mismo que si se hubiera reprocesado antes de cancelar (§37.31, 3): cuenta el alta que ya quedó `anterior_al_inicio`
 * y la que todavía no tiene hecho y el reproceso dejaría así.
 */
async function recogioLaApertura(
  dependencias: Dependencias,
  alta: SiLoRecogioLaApertura['alta'],
  cancelado: Cancelado,
): Promise<boolean> {
  const altas = await dependencias.pendientes.conDato([alta.evento], alta);
  return altas.some((registrada) => {
    if (registrada.estado === 'anterior_al_inicio') return true;
    if (registrada.estado === 'contabilizado' || registrada.estado === 'sin_partida') return false;
    if (registrada.estado !== 'con_error' && quedaraAnterior(dependencias, registrada, cancelado.contexto)) return true;
    throw new AltaPorContabilizar(cancelado.nombre);
  });
}

/** Con la regla del reproceso; si el alta no se puede evaluar, no se sabe y la cancelación espera. */
function quedaraAnterior({ catalogo }: Dependencias, { evento }: EventoConEstado, contexto: ContextoDeReglas): boolean {
  try {
    const plan = catalogo.de(evento.nombre)?.planear(evento, contexto);
    return !!plan && planDesdeElInicio(plan, contexto, evento) === null;
  } catch (error) {
    if (error instanceof ErrorEsperado) return false;
    throw error;
  }
}
