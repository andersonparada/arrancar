import type { TipoDeLabor, TipoDeLaborId } from '../../dominio/tipo-de-labor.js';

/** Guarda y recupera los tipos de labor para modificarlos. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioTiposDeLabor {
  buscar(id: TipoDeLaborId): Promise<TipoDeLabor | null>;
  agregar(tipoDeLabor: TipoDeLabor): Promise<void>;
  guardar(tipoDeLabor: TipoDeLabor): Promise<void>;
}
