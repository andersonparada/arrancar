import type { ContextoDeReglas, EventoParaRegla, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { HallazgoDeSalida } from '../../../dominio/hechos/salidas-de-la-puente.js';

/**
 * Cómo quedó una partida de la puente al completarla: lista para asentarse o sin lugar, porque la apertura ya la trae
 * (`anterior_al_inicio`) o no hay nada que mover. `reprocesar`: la salida que esperaba y ahora puede asentar lo demás.
 */
export type Resuelta =
  { partida: PartidaPlanificada } | { omitida: 'anterior_al_inicio' | 'sin_partida'; reprocesar?: HallazgoDeSalida };

export interface Hecho {
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
}

/** Si el instante es anterior al armado de las aperturas (o aún no se arman): lo que la apertura todavía ve. */
export const antesDeArmar = (momento: Date, { aperturaArmadaEn }: ContextoDeReglas): boolean =>
  !aperturaArmadaEn || momento < aperturaArmadaEn;

export const laMayor = (una: string, otra: string): string => (una > otra ? una : otra);
