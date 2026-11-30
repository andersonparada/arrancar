import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

/**
 * Si el documento puede ir a la cartera: el módulo está activo **y** su interruptor encendido (`funciones.cartera`).
 * Solo oculta lo que no tiene sentido pedir; el servidor valida siempre (`cartera_apagada`).
 */
export function usarCarteraEncendida() {
  const sesion = usarSesion();
  return computed(
    () => sesion.moduloActivo('cuentas-por-cobrar') && sesion.config('cuentas-por-cobrar.funciones.cartera', false),
  );
}
