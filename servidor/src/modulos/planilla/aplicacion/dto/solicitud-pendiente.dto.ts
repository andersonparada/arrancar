import type { TipoDeAutorizacion } from '../../dominio/embargos/datos-de-autorizacion.js';

/** Algo pedido sobre una orden de embargo que todavía espera a otra persona. */
export interface SolicitudPendiente {
  id: string;
  tipo: TipoDeAutorizacion;
  /** El monto de una devolución; `null` en lo demás o sin ver montos. */
  monto: string | null;
  solicitadaEn: string;
}
