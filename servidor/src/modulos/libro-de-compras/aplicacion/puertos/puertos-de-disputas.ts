import type { DisputaDeAnulacion, OrigenDeLaDisputa } from '../../dominio/disputa-de-anulacion.js';

export interface DisputaNueva {
  empresaId: string;
  documentoId: string;
  motivo: string;
  pruebaDePago: string;
  /** Primer día del último período con crédito. */
  periodoLimite: string;
  origen: OrigenDeLaDisputa;
}

export interface CierreDeDisputa {
  situacion: 'retirada' | 'aclarada';
  motivo: string;
  documentoNuevoId: string | null;
  cerradaPor: string;
}

/** Las disputas de anulación; RLS limita todo a la empresa de la transacción. */
export interface RepositorioDeDisputas {
  /** La disputa abierta del documento, si la hay. */
  abiertaDe(documentoId: string): Promise<DisputaDeAnulacion | null>;
  abrir(disputa: DisputaNueva): Promise<DisputaDeAnulacion>;
  cerrar(disputaId: string, cierre: CierreDeDisputa): Promise<void>;
  /** `true` si ese documento ya aclaró otra disputa (un documento aclara una sola). */
  yaAclaro(documentoId: string): Promise<boolean>;
}
