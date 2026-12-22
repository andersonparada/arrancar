import type { LineaPlanificada, OrigenDePartida } from './plan-de-hecho.js';

/**
 * Lo que cambia el Haber de una partida según dónde quedó el documento de origen (decisión del 2026-12-21, caso A/B/C).
 * Las líneas de la partida llevan el Haber del caso A en el mismo ejercicio; aquí van los otros dos:
 * - el origen tiene partida vigente de un ejercicio anterior al de la fecha de efecto de la partida: `ejercicioAnterior`;
 * - la apertura recogió el origen (quedó `anterior_al_inicio`), o no se sabe dónde quedó: `recogidoPorLaApertura`.
 * Si el hecho del origen está pendiente o con error, la partida espera.
 */
export interface DependenciaDelOrigen {
  origen: OrigenDePartida;
  /**
   * Cuando el alta del origen no lleva su id en los datos (el cierre de depreciación): el evento y el dato con que se
   * busca. De varias altas cuenta la última, y cada una se confirma contra el origen exacto.
   */
  altaPorDato?: { evento: string; llave: string; valor: string };
  ejercicioAnterior: LineaPlanificada[];
  recogidoPorLaApertura: LineaPlanificada[];
}
