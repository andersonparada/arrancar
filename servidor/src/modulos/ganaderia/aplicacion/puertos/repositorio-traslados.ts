import type { Traslado, TrasladoId } from '../../dominio/traslado.js';

/** Guarda y recupera los traslados. La seguridad por empresa y por finca (RLS) limita lo que se ve y se escribe. */
export interface RepositorioTraslados {
  buscar(id: TrasladoId): Promise<Traslado | null>;
  agregar(traslado: Traslado): Promise<void>;
  /**
   * Escribe la anulación. Devuelve falso si la fila no se pudo cambiar: el operador ve una punta del traslado pero no
   * tiene alcance sobre las dos fincas (la política de escritura exige las dos).
   */
  guardar(traslado: Traslado): Promise<boolean>;
}
