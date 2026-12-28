import type { HistoriaDelLote } from '../../dominio/errores-de-lotes.js';
import type { AnimalParaLote } from '../../dominio/pertenencia-a-lote.js';

/**
 * Las pertenencias de los animales a los lotes (`animales_en_lotes`) y la copia vigente en `animales.lote_id`, que se
 * escriben juntas en la transacción. La seguridad por empresa y por finca (RLS) limita lo que se ve.
 */
export interface PertenenciasALotes {
  /** Los animales pedidos que el operador ve (los que no aparecen no existen para él), con su lote de hoy. */
  animalesParaLote(animalIds: string[]): Promise<AnimalParaLote[]>;
  /** Las fechas de lo que ya pasó en el lote: entradas, salidas y traslados. */
  historiaDelLote(loteId: string): Promise<HistoriaDelLote>;
  /** Cuántos animales están hoy en el lote. */
  cabezasVigentes(loteId: string): Promise<number>;
  /**
   * Cuántos animales tenía el lote ese día, contando a los que salieron en él. `completas` es falso si el operador no ve
   * todas las fincas: un animal que después se fue a otra puede no contarse.
   */
  cabezasElDia(loteId: string, fecha: string): Promise<{ cabezas: number; completas: boolean }>;
  /** Cierra la pertenencia vigente de cada animal (si la tiene) un día antes de `fecha` y los abre en `loteId`. */
  agregar(animalIds: string[], destino: { loteId: string; fecha: string }): Promise<void>;
  /** Cierra la pertenencia vigente de cada animal un día antes de `fecha` y deja su lote en blanco. */
  sacar(animalIds: string[], fecha: string): Promise<void>;
}
