import {
  fechaDeOcurrencia,
  type ContextoDeReglas,
  type EventoParaRegla,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { HechoPorAnotar } from '../../puertos/puertos-de-hechos.js';
import { conError } from './anotaciones-de-hecho.js';

/** El plan de la regla o, si falla con un error esperado, el hecho por anotar con error. */
export function planearConRegla(
  regla: ReglaDeHecho,
  evento: EventoParaRegla,
  contexto: ContextoDeReglas,
): PlanDeHecho | HechoPorAnotar {
  try {
    return regla.planear(evento, contexto);
  } catch (error) {
    return conError(evento, fechaDeOcurrencia(evento), error);
  }
}
