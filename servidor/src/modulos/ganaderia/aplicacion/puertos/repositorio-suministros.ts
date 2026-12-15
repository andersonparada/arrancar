import type { Suministro, SuministroId } from '../../dominio/suministro.js';

/** Guarda y recupera los suministros. La seguridad por empresa y por finca del lote (RLS) limita lo que se ve. */
export interface RepositorioSuministros {
  buscar(id: SuministroId): Promise<Suministro | null>;
  agregar(suministro: Suministro): Promise<void>;
  /** Guarda lo único que cambia de un suministro ya registrado: su anulación. */
  guardarAnulacion(suministro: Suministro): Promise<void>;
}
