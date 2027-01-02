interface LoQueSabeLaSesion {
  config: <T>(clave: string, predeterminado: T) => T;
  moduloActivo: (modulo: string) => boolean;
}

/**
 * La empresa anota sus compras como pagadas: «Pago a proveedores» se ofrece en las notas de débito (el pago por
 * transferencia), como el servidor lo acepta.
 */
export const pagaComprasEnElLibro = (sesion: LoQueSabeLaSesion): boolean =>
  sesion.config<boolean>('libro-de-compras.compras_pagadas.activas', false) && sesion.moduloActivo('libro-de-compras');

/** «Pago a proveedores» lo reserva Cuentas por pagar solo si la empresa no anota sus compras como pagadas. */
export const proveedoresEnCuentasPorPagar = (sesion: LoQueSabeLaSesion): boolean =>
  sesion.moduloActivo('cuentas-por-pagar') && !pagaComprasEnElLibro(sesion);
