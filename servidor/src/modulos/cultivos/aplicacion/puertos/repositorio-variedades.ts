import type { Variedad, VariedadId } from '../../dominio/variedad.js';

/** Guarda y recupera las variedades para modificarlas. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioVariedades {
  buscar(id: VariedadId): Promise<Variedad | null>;
  agregar(variedad: Variedad): Promise<void>;
  guardar(variedad: Variedad): Promise<void>;
  eliminar(id: VariedadId): Promise<void>;
  /** Si otros registros la usan (hoy ninguno; CU-2 suma plantaciones y ciclos). */
  enUso(id: VariedadId): Promise<boolean>;
}
