import { usarSesion } from '@/modulos/core/almacenes/sesion';

const COMPRAS_PAGADAS = 'libro-de-compras.compras_pagadas.activas';

/**
 * Dónde se anotan las facturas pagadas con este dinero. Con «Compras ya pagadas» encendida se anotan en el libro y la
 * salida nace sola; si no, se pagan desde lo que se debe a los proveedores (cuando se lleva).
 */
export function usarPagoDesdeLasDeudas() {
  const sesion = usarSesion();
  const comprasPagadas = () => sesion.config(COMPRAS_PAGADAS, false);
  const pagaDesdeLasDeudas = () => sesion.moduloActivo('cuentas-por-pagar') && !comprasPagadas();
  return {
    comprasPagadas,
    pagaDesdeLasDeudas,
    facturas: () => ({ conCuentasPorPagar: pagaDesdeLasDeudas(), conComprasPagadas: comprasPagadas() }),
  };
}
