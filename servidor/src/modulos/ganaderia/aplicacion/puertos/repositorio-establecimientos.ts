import type { Establecimiento, EstablecimientoId } from '../../dominio/establecimiento.js';

/** Guarda y recupera los establecimientos para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioEstablecimientos {
  buscar(id: EstablecimientoId): Promise<Establecimiento | null>;
  agregar(establecimiento: Establecimiento): Promise<void>;
  guardar(establecimiento: Establecimiento): Promise<void>;
  eliminar(establecimiento: Establecimiento): Promise<void>;
}
