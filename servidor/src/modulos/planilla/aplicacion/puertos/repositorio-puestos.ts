import type { Puesto, PuestoId } from '../../dominio/puesto.js';

/** Guarda y recupera los puestos (con sus conceptos) para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioPuestos {
  buscar(id: PuestoId): Promise<Puesto | null>;
  agregar(puesto: Puesto): Promise<void>;
  /** Guarda lo cambiado y reemplaza los conceptos por los del puesto. */
  guardar(puesto: Puesto): Promise<void>;
  /**
   * @throws RecursoEnUso si una condición lo usa (la llave foránea no se lo permite).
   */
  eliminar(puesto: Puesto): Promise<void>;
}
