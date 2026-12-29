import type { Rubro, RubroId } from '../../dominio/rubro.js';

/** Guarda y recupera los rubros para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioRubros {
  buscar(id: RubroId): Promise<Rubro | null>;
  /** Con candado hasta que termine la transacción: nadie lo presupuesta ni le cambia sus orígenes mientras tanto. */
  bloquear(id: RubroId): Promise<Rubro | null>;
  /** Si tiene renglones en un presupuesto que ya se aprobó. */
  estaEnUnAprobado(id: RubroId): Promise<boolean>;
  agregar(rubro: Rubro): Promise<void>;
  guardar(rubro: Rubro): Promise<void>;
  /** Si algún presupuesto ya tiene renglones de este rubro. */
  tieneRenglones(id: RubroId): Promise<boolean>;
}
