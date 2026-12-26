import { ref, watch } from 'vue';
import { seAnotaHoy } from './anotar-hoy';
import { bloqueoPorEmbargo } from './bloqueo-por-embargo';
import { motivoDelRechazo } from './motivo-del-rechazo';

/**
 * Por qué el servidor no pagó, para dejarlo en la pantalla: el que detiene el pago por un embargo va arriba, con su
 * recordatorio; cualquier otro, junto al botón «Pagar». Se borra al intentar de nuevo o al cambiar lo que se paga.
 */
export function usarBloqueoDelPago(loQueSePaga: () => unknown) {
  const bloqueo = ref<string | null>(null);
  const rechazo = ref<string | null>(null);
  /** El rechazo fue por la fecha: se puede anotar hoy guardando el día en que se entregó. */
  const porLaFecha = ref(false);
  watch(loQueSePaga, () => (rechazo.value = null));

  async function vigilar(pagar: () => Promise<void>): Promise<void> {
    bloqueo.value = null;
    rechazo.value = null;
    porLaFecha.value = false;
    try {
      await pagar();
    } catch (error) {
      bloqueo.value = bloqueoPorEmbargo(error);
      rechazo.value = bloqueo.value ? null : motivoDelRechazo(error);
      porLaFecha.value = seAnotaHoy(error);
      throw error;
    }
  }

  return { bloqueo, rechazo, porLaFecha, vigilar };
}
