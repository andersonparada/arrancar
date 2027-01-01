import { usarSesion } from '@/modulos/core/almacenes/sesion';

const COMPRAS_PAGADAS = 'libro-de-compras.compras_pagadas.activas';

/**
 * Si las facturas se pagan desde lo que se debe a los proveedores. Con «Compras ya pagadas» encendida no: las facturas
 * se anotan pagadas en el libro y el dinero guardado sale como «Otra cosa».
 */
export function usarPagoDesdeLasDeudas() {
  const sesion = usarSesion();
  const comprasPagadas = () => sesion.config(COMPRAS_PAGADAS, false);
  return {
    comprasPagadas,
    pagaDesdeLasDeudas: () => sesion.moduloActivo('cuentas-por-pagar') && !comprasPagadas(),
  };
}
