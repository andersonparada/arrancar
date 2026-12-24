import { computed } from 'vue';
import { useRoute } from 'vue-router';

/** Lo que llevan los enlaces al recibo recién emitido; desde cualquier otro lado es una reimpresión. */
export const AL_EMITIR = { emision: '1' };

export function usarReimpresion() {
  const ruta = useRoute();
  return computed(() => ruta.query.emision !== AL_EMITIR.emision);
}
