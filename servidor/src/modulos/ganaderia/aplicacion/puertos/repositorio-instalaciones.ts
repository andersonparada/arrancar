import type { Instalacion, InstalacionId } from '../../dominio/instalacion.js';

/** Guarda y recupera las instalaciones para modificarlos. La RLS deja solo las de las fincas visibles. */
export interface RepositorioInstalaciones {
  buscar(id: InstalacionId): Promise<Instalacion | null>;
  agregar(instalacion: Instalacion): Promise<void>;
  guardar(instalacion: Instalacion): Promise<void>;
  eliminar(instalacion: Instalacion): Promise<void>;
}
