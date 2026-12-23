import type { ClaseSinCartera, PendienteSinCartera } from '../../../core/contratos/libro-de-ventas.contratos.js';

export interface BajaSinCarteraNueva {
  documentoId: string;
  clase: ClaseSinCartera;
  montoCentavos: number;
  fecha: string;
  referenciaEnDestinoId: string;
}

/** Lo que de Libro de ventas está fuera de la cartera; RLS limita todo a la empresa de la transacción. */
export interface RepositorioSinCartera {
  /** Los pendientes con saldo, del documento más antiguo al más nuevo. */
  pendientes(documentoId?: string): Promise<PendienteSinCartera[]>;
  /** Deja la fila del documento para esta transacción. */
  bloquear(documentoId: string): Promise<void>;
  /** Guarda la baja y deja el documento con destino en la cartera. */
  darDeBaja(baja: BajaSinCarteraNueva): Promise<void>;
}
