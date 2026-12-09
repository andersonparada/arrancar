import type { Cultivo, CultivoId } from '../../dominio/cultivo.js';

/** Guarda y recupera los cultivos para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioCultivos {
  buscar(id: CultivoId): Promise<Cultivo | null>;
  agregar(cultivo: Cultivo): Promise<void>;
  guardar(cultivo: Cultivo): Promise<void>;
}
