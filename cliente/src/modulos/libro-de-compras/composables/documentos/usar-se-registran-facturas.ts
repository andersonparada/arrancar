import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { hayDestinosDeCompra } from './destinos-de-compra';

/** Si hay a dónde registrar una factura. Sin eso las pantallas solo consultan y descartan. */
export const usarSeRegistranFacturas = (): boolean => hayDestinosDeCompra(usarSesion().moduloActivo);
