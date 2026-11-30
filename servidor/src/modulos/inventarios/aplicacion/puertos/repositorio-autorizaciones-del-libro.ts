import type { AutorizacionDelLibro, AutorizacionDelLibroId } from '../../dominio/autorizacion-del-libro.js';

/** Guarda y recupera las autorizaciones del libro para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioAutorizacionesDelLibro {
  buscar(id: AutorizacionDelLibroId): Promise<AutorizacionDelLibro | null>;
  agregar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void>;
  guardar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void>;
  eliminar(autorizacionDelLibro: AutorizacionDelLibro): Promise<void>;
}
