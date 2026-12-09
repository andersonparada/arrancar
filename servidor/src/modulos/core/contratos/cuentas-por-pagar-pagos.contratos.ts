/** Cómo se pagó, tal como lo dicen los eventos `cuentas-por-pagar.pago_registrado` y `pago_anulado`. */
export type FormaDePagoEnContrato =
  'cheque' | 'nota_de_debito' | 'nota_ligada' | 'cuenta_de_apertura' | 'efectivo' | 'cheque_de_apertura' | 'tarjeta';

/**
 * Qué cuenta usa Contabilidad en el Haber del pago. `tarjeta`: Debe Proveedores / Haber la cuenta de pasivo de la tarjeta
 * (el pago con tarjeta no descuenta retenciones).
 */
export type EfectoDePagoEnContrato =
  'banco' | 'transitoria_por_aplicar' | 'apertura' | 'correccion_de_error' | 'efectivo' | 'tarjeta';
