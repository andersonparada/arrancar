import type {
  AvisoDelHecho,
  ContextoDeReglas,
  EventoParaRegla,
  PartidaPlanificada,
} from '../../../dominio/hechos/plan-de-hecho.js';
import type { HallazgoDeSalida } from '../../../dominio/hechos/salidas-de-la-puente.js';

/**
 * Cómo quedó una partida de la puente al completarla: lista para asentarse o sin lugar, porque la apertura ya la trae
 * (`anterior_al_inicio`) o no hay nada que mover. `reprocesar`: la salida que esperaba y ahora puede asentar lo demás.
 */
export type Resuelta = { partida: PartidaPlanificada; detalle?: string } | Omitida;

export interface Omitida {
  omitida: 'anterior_al_inicio' | 'sin_partida';
  reprocesar?: HallazgoDeSalida;
  /** Lo que el contador debe revisar aunque no haya partida, con su texto y la fecha en que se ve. */
  aviso?: AvisoDelHecho;
  detalle?: string;
  fechaDelHecho?: string;
}

export interface Hecho {
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
}

export const laMayor = (una: string, otra: string): string => (una > otra ? una : otra);
