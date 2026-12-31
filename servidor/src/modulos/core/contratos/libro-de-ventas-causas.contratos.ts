/** Por qué se anula un documento de venta. `rechazada_por_la_sat` solo la pide la venta que se anula. */
export type CausaDeAnulacionDeVenta =
  'fel_anulada_en_la_sat' | 'error_de_captura' | 'no_corresponde_a_la_empresa' | 'rechazada_por_la_sat';
