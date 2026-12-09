import type { Destino, DestinoId } from '../../dominio/destino.js';

/** Guarda y recupera los destinos para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDestinos {
  buscar(id: DestinoId): Promise<Destino | null>;
  agregar(destino: Destino): Promise<void>;
  guardar(destino: Destino): Promise<void>;
}
