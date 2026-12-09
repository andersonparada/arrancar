import type { Rubro, RubroId } from '../../dominio/rubro.js';

/** Guarda y recupera los rubros para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioRubros {
  buscar(id: RubroId): Promise<Rubro | null>;
  agregar(rubro: Rubro): Promise<void>;
  guardar(rubro: Rubro): Promise<void>;
  /** Borra de verdad el rubro; antes hay que comprobar que nadie lo use. */
  eliminar(id: RubroId): Promise<void>;
  /** Si otros registros dependen del rubro. */
  enUso(id: RubroId): Promise<boolean>;
}
