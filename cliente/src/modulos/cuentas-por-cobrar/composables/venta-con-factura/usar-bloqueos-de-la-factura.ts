import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { usarPuestoDeVenta } from '../usar-puesto-de-venta';

/** Lo que de la caja elegida impide registrar: venta directa sin permiso, o sin turno abierto. */
export function usarBloqueosDeLaFactura(puesto: ReturnType<typeof usarPuestoDeVenta>) {
  const sesion = usarSesion();
  return {
    sinPermisoDeDirecta: computed(
      () => puesto.esDirecta.value && !sesion.puede('cuentas-por-cobrar.ventas.vender-sin-turno'),
    ),
    sinTurno: computed(
      () => !!puesto.caja.value && !puesto.esDirecta.value && !puesto.turno.value && !puesto.buscando.value,
    ),
  };
}
