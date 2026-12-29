import type { Rubro } from '../../dominio/rubro.js';

/** Los ids ligados a un rubro. */
export interface OrigenesLigados {
  cuentaIds: string[];
  conceptoIds: string[];
}

export interface RepositorioOrigenes {
  deRubro(rubroId: string): Promise<OrigenesLigados>;
  /** Deja al rubro exactamente con esos orígenes. */
  reemplazar(rubro: Rubro, origenes: OrigenesLigados): Promise<void>;
}
