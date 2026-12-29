import { onScopeDispose, ref } from 'vue';

export const AVISO_DE_BLOQUEO =
  'No se pudo dejar la pantalla encendida: alargue el tiempo de bloqueo de su teléfono mientras camina.';

function crearCandado(sinBloqueo: { value: boolean }) {
  let candado: WakeLockSentinel | null = null;
  let quiere = false;
  return {
    quiere: () => quiere,
    async pedir(): Promise<void> {
      quiere = true;
      try {
        candado = await navigator.wakeLock.request('screen');
        sinBloqueo.value = false;
      } catch {
        sinBloqueo.value = true;
      }
    },
    soltar(): void {
      quiere = false;
      void candado?.release().catch(() => {});
      candado = null;
    },
  };
}

/** Pide que la pantalla no se apague; el navegador la suelta al ocultar la página y se vuelve a pedir al regresar. */
export function usarPantallaEncendida() {
  const sinBloqueo = ref(false);
  const candado = crearCandado(sinBloqueo);
  const alCambiar = () => {
    if (candado.quiere() && document.visibilityState === 'visible') void candado.pedir();
  };
  document.addEventListener('visibilitychange', alCambiar);
  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', alCambiar);
    candado.soltar();
  });
  return { sinBloqueo, pedir: candado.pedir, soltar: candado.soltar };
}
