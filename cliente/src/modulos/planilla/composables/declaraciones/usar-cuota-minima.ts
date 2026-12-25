import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDeclaraciones } from '../../servicios/declaraciones.api';
import type { CuotaMinima, Declaracion } from '../../servicios/declaraciones.tipos';

/** El estimado por persona de la declaración abierta; sin cifras a la vista o anulada no se pide. */
export function usarCuotaMinima(declaracion: Ref<Declaracion | null>) {
  const cuotaMinima = ref<CuotaMinima | null>(null);
  watch(declaracion, async (actual) => {
    if (!actual || actual.cifrasOcultas || actual.estado === 'anulada' || actual.total === null) {
      cuotaMinima.value = null;
      return;
    }
    try {
      cuotaMinima.value = await apiDeclaraciones.cuotaMinima(actual.id);
    } catch (error) {
      cuotaMinima.value = null;
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudo cargar la cuota mínima.');
    }
  });
  return cuotaMinima;
}
