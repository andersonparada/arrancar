import { nextTick, watch } from 'vue';
import type { Router } from 'vue-router';
import { RUTA_DE_CONTRASENA } from './reglas-de-acceso';

/**
 * Lleva a cambiar la contraseña cuando la pide una empresa a la que se cambió, también fuera del selector (el cambio de
 * cajero del mostrador). Espera a que la página se desmonte: sus guardias de salida (el mostrador bloqueado, un borrador
 * sin guardar) dejan de contar y no pueden vetar el paso, que dejaría la pantalla en blanco.
 */
export function usarContrasenaPendiente(
  sesion: { readonly debeCambiarContrasena: boolean },
  router: Pick<Router, 'replace'>,
): void {
  watch(
    () => sesion.debeCambiarContrasena,
    async (debe) => {
      if (!debe) return;
      await nextTick();
      await router.replace({ name: RUTA_DE_CONTRASENA });
    },
  );
}
