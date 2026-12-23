import { ref, watch } from 'vue';
import { apiLotesVencidos, type SalidaConVencidos, type VistaDeLotesVencidos } from '../servicios/lotes-vencidos.api';
import { motivoEscrito } from './autorizacion-de-vencido';

/**
 * Lo que se va a autorizar, tal como lo calcula el servidor. Se lee al abrir la ventana, antes de que alguien escriba
 * su contraseña.
 */
export function usarVistaDeVencidos(salida: () => SalidaConVencidos | null) {
  const vista = ref<VistaDeLotesVencidos | null>(null);
  const fallo = ref('');

  async function leer(actual: SalidaConVencidos): Promise<void> {
    try {
      vista.value = await apiLotesVencidos.ver({ ...actual, ...motivoEscrito({ motivo: null, motivoTexto: '' }) });
    } catch (error) {
      fallo.value = error instanceof Error ? error.message : 'No se pudo leer lo que se va a autorizar.';
    }
  }

  watch(
    () => JSON.stringify(salida()),
    () => {
      vista.value = null;
      fallo.value = '';
      const actual = salida();
      if (actual) void leer(actual);
    },
    { immediate: true },
  );

  return { vista, fallo };
}
