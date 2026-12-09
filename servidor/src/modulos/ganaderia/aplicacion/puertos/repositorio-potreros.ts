import type { DatosDePotrero } from '../../dominio/potrero.js';

/** Guarda los datos ganaderos de una parcela. La seguridad por empresa (RLS) limita lo que se escribe. */
export interface RepositorioPotreros {
  /** Crea la fila del potrero la primera vez y la reemplaza después. */
  guardar(potrero: { parcelaId: string; localidadId: string; datos: DatosDePotrero }): Promise<void>;
}
