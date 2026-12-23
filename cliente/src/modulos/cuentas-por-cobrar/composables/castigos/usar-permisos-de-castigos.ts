import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';

const P = 'cuentas-por-cobrar';

/** Qué se puede hacer con los castigos: el permiso y la función «cartera» encendida (leer no la pide). */
export function usarPermisosDeCastigos() {
  const sesion = usarSesion();
  const cartera = computed(() => sesion.config(`${P}.funciones.cartera`, false));
  const con = (accion: string) => computed(() => cartera.value && sesion.puede(`${P}.castigos.${accion}`));
  return {
    ver: computed(() => sesion.puede(`${P}.castigos.ver`)),
    crear: con('crear'),
    anular: con('anular'),
    recuperar: con('recuperar'),
  };
}
