import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { VARIABLE_DE_COMPRAS_PAGADAS } from '../../textos-de-compras-pagadas';
import { hayDestinosDeCompra } from './destinos-de-compra';

/** Si hay a dónde registrar una factura. Sin eso las pantallas solo consultan y descartan. */
export function usarSeRegistranFacturas(): boolean {
  const sesion = usarSesion();
  return hayDestinosDeCompra(sesion.moduloActivo, sesion.config(VARIABLE_DE_COMPRAS_PAGADAS, false));
}
