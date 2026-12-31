/** Funciones de Órdenes de compra que llama el servidor (ver `ejecucion-de-funciones.ts`). */
export const DE_LA_APLICACION_DE_COMPRAS: readonly string[] = [
  // Sí o no, de la empresa de la transacción: la ve quien no alcanza todas las localidades.
  'compras.la_empresa_usa_localidades()',
  // Impedimento para desactivar: cuenta entre las empresas de la cuenta y devuelve solo un número.
  'compras.ordenes_abiertas_de_la_cuenta(uuid)',
];
