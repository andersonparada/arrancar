import type { FiestaLocal, FiestaLocalId } from '../../dominio/fiesta-local.js';

/** Guarda y recupera las fiestas locales para modificarlas. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioFiestasLocales {
  buscar(id: FiestaLocalId): Promise<FiestaLocal | null>;
  agregar(fiestaLocal: FiestaLocal): Promise<void>;
  guardar(fiestaLocal: FiestaLocal): Promise<void>;
  eliminar(fiestaLocal: FiestaLocal): Promise<void>;
}
