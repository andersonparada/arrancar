interface LoQueSabeLaSesion {
  config: <T>(clave: string, predeterminado: T) => T;
  moduloActivo: (modulo: string) => boolean;
}

/**
 * La empresa anota sus compras como pagadas y no usa Cuentas por pagar: «Pago a proveedores» se ofrece en las notas de
 * débito (el pago por transferencia), como el servidor lo acepta.
 */
export const pagaComprasSinCuentasPorPagar = (sesion: LoQueSabeLaSesion): boolean =>
  sesion.config<boolean>('libro-de-compras.compras_pagadas.activas', false) &&
  sesion.moduloActivo('libro-de-compras') &&
  !sesion.moduloActivo('cuentas-por-pagar');
