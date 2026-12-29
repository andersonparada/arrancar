import type { OrigenDeDocumentoEnContrato } from './cuentas-por-pagar.contratos.js';

/** Cómo se pagó, tal como lo dicen los eventos `cuentas-por-pagar.pago_registrado` y `pago_anulado`. */
export type FormaDePagoEnContrato =
  | 'cheque'
  | 'nota_de_debito'
  | 'nota_ligada'
  | 'cuenta_de_apertura'
  | 'efectivo'
  | 'cheque_de_apertura'
  | 'tarjeta'
  | 'compensacion';

/**
 * Qué cuenta usa Contabilidad en el Haber del pago. `tarjeta`: Debe Proveedores / Haber la cuenta de pasivo de la tarjeta
 * (el pago con tarjeta no descuenta retenciones).
 */
export type EfectoDePagoEnContrato =
  'banco' | 'transitoria_por_aplicar' | 'apertura' | 'correccion_de_error' | 'efectivo' | 'tarjeta';

/** Lo que un pago entregó a un cargo, para que Contabilidad reparta la partida. `retencionDescontadaCentavos` es informativa: Contabilidad no la usa. */
export interface AplicacionDelPagoEnElEvento {
  documentoId: string;
  documentoDeCompraId: string | null;
  origen: OrigenDeDocumentoEnContrato;
  montoCentavos: number;
  retencionDescontadaCentavos: number;
  tieneActivoFijo: boolean;
}
