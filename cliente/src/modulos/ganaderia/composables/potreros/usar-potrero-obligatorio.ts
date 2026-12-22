import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/** Si la empresa pide elegir el potrero en cada alta y traslado (`ganaderia.ubicacion.potrero_obligatorio`). */
export function usarPotreroObligatorio() {
  const sesion = usarSesion();
  return computed(() => sesion.config('ganaderia.ubicacion.potrero_obligatorio', false));
}
