import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { PermisosDePagos } from './acciones-de-pago';

/** Lo que quien mira puede hacer con pagos y retiros; solo oculta, el servidor valida siempre. */
export function usarPermisosDePagos(): PermisosDePagos {
  const sesion = usarSesion();
  return {
    pagar: sesion.puede('planilla.pagos.pagar'),
    anular: sesion.puede('planilla.pagos.anular'),
    verMontos: sesion.puede('planilla.montos.ver'),
    verCuentas: sesion.puede('planilla.trabajadores.cuenta-bancaria'),
  };
}
