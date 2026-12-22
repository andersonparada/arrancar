import type { LineaPlanificada, OrigenDePartida } from './plan-de-hecho.js';

/**
 * Lo que cambia el Haber de una partida según dónde quedó el documento de origen (decisión del 2026-12-21, caso A/B/C).
 * Las líneas de la partida llevan el Haber del caso A en el mismo ejercicio; aquí van los otros dos:
 * - el origen tiene partida vigente de un ejercicio anterior al de la partida: `ejercicioAnterior`;
 * - la apertura recogió el origen (quedó `anterior_al_inicio`), o no se sabe dónde quedó: `recogidoPorLaApertura`.
 * Si el hecho del origen está pendiente o con error, la partida espera.
 */
export interface DependenciaDelOrigen {
  origen: OrigenDePartida;
  /** El ejercicio de la partida que depende del origen. */
  ejercicio: number;
  ejercicioAnterior: LineaPlanificada[];
  recogidoPorLaApertura: LineaPlanificada[];
}
