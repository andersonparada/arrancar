import type { Jornada, JornadaId } from '../../dominio/jornada.js';

/** Guarda y recupera las jornadas. La seguridad por empresa y por finca (RLS) limita lo que se ve. */
export interface RepositorioJornadas {
  buscar(id: JornadaId): Promise<Jornada | null>;
  agregar(jornada: Jornada): Promise<void>;
  guardar(jornada: Jornada): Promise<void>;
  eliminar(jornada: Jornada): Promise<void>;
}
