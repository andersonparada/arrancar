import type { Fierro, FierroId } from '../../dominio/fierro.js';

/** Guarda y recupera los fierros para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioFierros {
  buscar(id: FierroId): Promise<Fierro | null>;
  /** Igual que `buscar`, con la fila bloqueada hasta el final de la transacción (para cambiarle los archivos). */
  buscarBloqueando(id: FierroId): Promise<Fierro | null>;
  agregar(fierro: Fierro): Promise<void>;
  eliminar(fierro: Fierro): Promise<void>;
  guardar(fierro: Fierro): Promise<void>;
}
