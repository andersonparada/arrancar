export type ClaseDeLiquidacion =
  | 'contado_caja'
  | 'valores_por_depositar'
  | 'contado_banco'
  | 'tarjeta_por_liquidar'
  | 'por_cobrar_sin_cartera'
  | 'compensacion'
  | 'en_especie'
  | 'sin_contraprestacion'
  | 'devuelto_caja'
  | 'devuelto_valores_por_depositar'
  | 'devuelto_banco'
  | 'reverso_tarjeta_por_liquidar'
  | 'rebaja_por_cobrar_sin_cartera'
  | 'saldo_a_favor_sin_cartera';

/** Cómo se liquidó un documento sin cartera, o la contrapartida de su anulación; el dinero viaja como texto. */
export interface LiquidacionDeVenta {
  id: string;
  momento: 'registro' | 'anulacion';
  clase: ClaseDeLiquidacion;
  monto: string;
  cuentaBancariaId: string | null;
  referencia: string | null;
  motivoSinContraprestacion: string | null;
  motivo: string | null;
}

export type DestinoDelDinero = 'devolver' | 'saldo_a_favor';
