import type { Cultivo, CultivoId } from '../../dominio/cultivo.js';

/** Guarda y recupera los cultivos para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioCultivos {
  buscar(id: CultivoId): Promise<Cultivo | null>;
  agregar(cultivo: Cultivo): Promise<void>;
  guardar(cultivo: Cultivo): Promise<void>;
  /** Borra de verdad el cultivo; antes hay que comprobar que nadie lo use. */
  eliminar(id: CultivoId): Promise<void>;
  /** Si otros registros dependen del cultivo. */
  enUso(id: CultivoId): Promise<boolean>;
}
