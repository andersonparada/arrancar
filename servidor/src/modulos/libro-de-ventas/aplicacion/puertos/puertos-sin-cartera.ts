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
  /** Lo que queda (o sobra, si es negativo) de un documento que ya se ingresó; `null` si nunca se ingresó. */
  saldoTrasElIngreso(documentoId: string): Promise<number | null>;
  /** Guarda la baja, deja el documento con destino en la cartera y marca las retenciones que ya descontó. */
  darDeBaja(baja: BajaSinCarteraNueva): Promise<void>;
}
