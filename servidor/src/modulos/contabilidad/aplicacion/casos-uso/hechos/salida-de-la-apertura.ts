import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import { despuesDeArmar } from '../../../dominio/hechos/momento-de-la-apertura.js';
import {
  type CancelacionPlanificada,
  type ContextoDeReglas,
  type EventoParaRegla,
  type PartidaPlanificada,
  type SiLoRecogioLaApertura,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { planDesdeElInicio } from '../../../dominio/hechos/plan-desde-el-inicio.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

type Dependencias = Pick<DependenciasDeHechos, 'pendientes' | 'catalogo' | 'origenes'>;

interface Cancelado {
  plan: CancelacionPlanificada;
  contexto: ContextoDeReglas;
  /** El evento que cancela. */
  evento: EventoParaRegla;
  /** Cuántas partidas se anularon o reversaron. */
  deshechas: number;
}

/**
 * La partida que la cancelación pide cuando no hubo nada que deshacer y al alta la recogió la apertura; `null` en lo
 * demás (también si la propia cancelación es anterior al inicio: la apertura ya la recoge) y si el alta se registró
 * tarde y el rearme anuló su partida: el contador nunca la puso en la suya (CT-ORI-p).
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
  const alta = await altaRecogida(dependencias, regla.alta, cancelado);
  if (!alta || (await seRegistroTarde(dependencias, alta, cancelado))) return null;
  if ('porRevisar' in regla.salida) throw regla.salida.porRevisar();
  return regla.salida.partida;
}

/**
 * Lo mismo que si se hubiera reprocesado antes de cancelar (§37.31, 3): cuenta el alta que ya quedó `anterior_al_inicio`
 * y la que todavía no tiene hecho y el reproceso dejaría así.
 */
async function altaRecogida(
  dependencias: Dependencias,
  alta: SiLoRecogioLaApertura['alta'],
  cancelado: Cancelado,
): Promise<EventoConEstado | undefined> {
  const altas = await dependencias.pendientes.conDato([alta.evento], alta);
  return altas.find((registrada) => {
    if (registrada.estado === 'anterior_al_inicio') return true;
    if (registrada.estado === 'contabilizado' || registrada.estado === 'sin_partida') return false;
    if (registrada.estado !== 'con_error' && quedaraAnterior(dependencias, registrada, cancelado.contexto)) return true;
    throw new AltaPorContabilizar(cancelado.evento.nombre);
  });
}

/** Solo cuando la anulación quedó antes del armado vigente: la de después se asienta como siempre. */
async function seRegistroTarde(
  { origenes }: Dependencias,
  { evento: alta }: EventoConEstado,
  { evento, contexto }: Cancelado,
): Promise<boolean> {
  return !despuesDeArmar(evento, contexto) && origenes.tuvoPartidaAnulada(alta.id, evento.ocurridoEn);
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
