import type { PuntoDePeso } from '../../dominio/ganancia-diaria.js';

/** Los pesos recientes por id, del más antiguo al más reciente; los ids sin pesajes no aparecen. */
export type PesosPorId = Record<string, PuntoDePeso[]>;

/**
 * Lo mínimo que las listas necesitan para mostrar el último peso y la ganancia: los últimos pesajes de cada animal o
 * lote (el peso del lote es el promedio de sus cabezas pesadas). La seguridad (RLS) limita lo que se ve.
 */
export interface PesosRecientes {
  deLosAnimales(animalIds: readonly string[]): Promise<PesosPorId>;
  deLosLotes(loteIds: readonly string[]): Promise<PesosPorId>;
}
