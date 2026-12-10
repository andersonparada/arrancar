import type { Lote, LoteId } from '../../dominio/lote.js';

/** Guarda y recupera los lotes para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioLotes {
  buscar(id: LoteId): Promise<Lote | null>;
  agregar(lote: Lote): Promise<void>;
  guardar(lote: Lote): Promise<void>;
  eliminar(lote: Lote): Promise<void>;
}
