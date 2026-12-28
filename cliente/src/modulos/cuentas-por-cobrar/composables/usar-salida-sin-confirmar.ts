import type { Ref } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarAvisoAlSalir } from '@/modulos/core/composables/usar-aviso-al-salir';
import { TODAVIA_SIN_CONFIRMAR } from '../textos-de-venta-sin-confirmar';

/**
 * No perder lo escrito ni una venta sin confirmar: el navegador pregunta antes de recargar y, con la duda, no se cambia
 * de pantalla (sin sesión sí, para poder volver a entrar).
 * @returns cómo hacer algo que descartaría la venta: con la duda, solo avisa.
 */
export function usarSalidaSinConfirmar(sinConfirmar: Ref<boolean>, hayAlgoEscrito: () => boolean) {
  const sesion = usarSesion();
  const avisar = () => usarAvisos().error(TODAVIA_SIN_CONFIRMAR);
  usarAvisoAlSalir(() => sinConfirmar.value || hayAlgoEscrito());
  onBeforeRouteLeave(() => {
    if (!sinConfirmar.value || !sesion.usuario) return true;
    avisar();
    return false;
  });
  return (descartar: () => void) => (sinConfirmar.value ? avisar() : descartar());
}
