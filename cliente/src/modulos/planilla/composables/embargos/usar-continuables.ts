import { ref, watch } from 'vue';
import { apiDescuentos } from '../../servicios/descuentos.api';
import type { OrdenContinuable } from '../../servicios/embargos.tipos';

/** Las órdenes que se pueden continuar de la persona y la clase elegidas. */
export function usarContinuables(de: () => { trabajadorId: string | null; clase: string | null }) {
  const continuables = ref<OrdenContinuable[]>([]);
  watch(
    () => [de().trabajadorId, de().clase],
    async ([trabajadorId, clase]) => {
      continuables.value = [];
      if (!trabajadorId || !clase) return;
      // Es una ayuda al escribir: si no se puede leer, la orden se registra como nueva.
      continuables.value = await apiDescuentos.continuables(trabajadorId, clase).catch(() => []);
    },
    { immediate: true },
  );
  return continuables;
}
