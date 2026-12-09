import type { Jornalero, JornaleroId } from '../../dominio/jornalero.js';

/** Guarda y recupera los jornaleros para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioJornaleros {
  buscar(id: JornaleroId): Promise<Jornalero | null>;
  agregar(jornalero: Jornalero): Promise<void>;
  guardar(jornalero: Jornalero): Promise<void>;
}
