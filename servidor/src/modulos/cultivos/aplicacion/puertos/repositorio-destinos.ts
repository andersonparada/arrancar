import type { Destino, DestinoId } from '../../dominio/destino.js';

/** Guarda y recupera los destinos para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioDestinos {
  buscar(id: DestinoId): Promise<Destino | null>;
  agregar(destino: Destino): Promise<void>;
  guardar(destino: Destino): Promise<void>;
  /** Borra de verdad el destino; antes hay que comprobar que nadie lo use. */
  eliminar(id: DestinoId): Promise<void>;
  /** Si otros registros dependen del destino. */
  enUso(id: DestinoId): Promise<boolean>;
}
