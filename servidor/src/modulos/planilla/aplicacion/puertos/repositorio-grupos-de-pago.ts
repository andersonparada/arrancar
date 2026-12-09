import type { GrupoDePago, GrupoDePagoId } from '../../dominio/grupo-de-pago.js';

/** Guarda y recupera los grupos de pago para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioGruposDePago {
  buscar(id: GrupoDePagoId): Promise<GrupoDePago | null>;
  agregar(grupoDePago: GrupoDePago): Promise<void>;
  guardar(grupoDePago: GrupoDePago): Promise<void>;
  eliminar(grupoDePago: GrupoDePago): Promise<void>;
}
