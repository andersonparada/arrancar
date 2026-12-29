import type { Rubro, RubroId } from '../../dominio/rubro.js';

/** Guarda y recupera los rubros para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioRubros {
  buscar(id: RubroId): Promise<Rubro | null>;
  agregar(rubro: Rubro): Promise<void>;
  guardar(rubro: Rubro): Promise<void>;
}
