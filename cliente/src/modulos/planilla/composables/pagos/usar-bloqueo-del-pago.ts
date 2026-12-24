import { ref } from 'vue';
import { bloqueoPorEmbargo } from './bloqueo-por-embargo';

/** El error del pago sigue su camino (aviso y campos); además, el que lo detiene por un embargo se queda en la pantalla. */
export function usarBloqueoDelPago() {
  const bloqueo = ref<string | null>(null);

  async function vigilar(pagar: () => Promise<void>): Promise<void> {
    bloqueo.value = null;
    try {
      await pagar();
    } catch (error) {
      bloqueo.value = bloqueoPorEmbargo(error);
      throw error;
    }
  }

  return { bloqueo, vigilar };
}
