import { ref, watch } from 'vue';
import { bloqueoPorEmbargo } from './bloqueo-por-embargo';
import { motivoDelRechazo } from './motivo-del-rechazo';

/**
 * Por qué el servidor no pagó, para dejarlo en la pantalla: el que detiene el pago por un embargo va arriba, con su
 * recordatorio; cualquier otro, junto al botón «Pagar». Se borra al intentar de nuevo o al cambiar lo que se paga.
 */
export function usarBloqueoDelPago(loQueSePaga: () => unknown) {
  const bloqueo = ref<string | null>(null);
  const rechazo = ref<string | null>(null);
  watch(loQueSePaga, () => (rechazo.value = null));

  async function vigilar(pagar: () => Promise<void>): Promise<void> {
    bloqueo.value = null;
    rechazo.value = null;
    try {
      await pagar();
    } catch (error) {
      bloqueo.value = bloqueoPorEmbargo(error);
      rechazo.value = bloqueo.value ? null : motivoDelRechazo(error);
      throw error;
    }
  }

  return { bloqueo, rechazo, vigilar };
}
