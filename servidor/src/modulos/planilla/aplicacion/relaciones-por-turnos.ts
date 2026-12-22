import type { RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

/**
 * Las relaciones repartidas en turnos sin repetir persona: el primer turno lleva la primera relación de cada quien, el
 * segundo la segunda, etc. Los lectores que responden por persona se consultan una vez por turno. La lista viene en orden
 * de fecha de fin y los turnos lo conservan.
 */
export function porTurnos(relaciones: readonly RelacionPorLiquidar[]): RelacionPorLiquidar[][] {
  const turnos: RelacionPorLiquidar[][] = [];
  const vistas = new Map<string, number>();
  for (const relacion of relaciones) {
    const turno = vistas.get(relacion.trabajadorId) ?? 0;
    vistas.set(relacion.trabajadorId, turno + 1);
    (turnos[turno] ??= []).push(relacion);
  }
  return turnos;
}
