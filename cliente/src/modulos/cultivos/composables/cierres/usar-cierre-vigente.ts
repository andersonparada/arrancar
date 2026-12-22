import { ref, watch, type Ref } from 'vue';
import { apiCierres, type CierreDeCiclo } from '../../servicios/cierres.api';
import type { Ciclo } from '../../servicios/ciclos.api';

/**
 * El cierre vigente del ciclo para la pestaña «Cierre». Se pide solo al abrir la pestaña de un ciclo cerrado (un ciclo
 * que nunca se cerró no tiene cierre y el servidor respondería «no encontrado»); sale de ahí si el ciclo se reabre.
 */
export function usarCierreVigente(ciclo: Ref<Ciclo | null>, pestana: Ref<string>) {
  const cierre = ref<CierreDeCiclo | null>(null);
  const cargando = ref(false);
  const fallo = ref('');

  async function cargar(): Promise<void> {
    if (!ciclo.value) return;
    [cargando.value, fallo.value] = [true, ''];
    try {
      cierre.value = await apiCierres.obtener(ciclo.value.id);
    } catch (error) {
      fallo.value = error instanceof Error ? error.message : 'No se pudo cargar el cierre.';
    } finally {
      cargando.value = false;
    }
  }

  watch(
    () => [pestana.value, ciclo.value?.estado, ciclo.value?.fechaDeCierre] as const,
    ([actual, estado]) => {
      if (actual !== 'cierre') return;
      if (estado === 'cerrado') void cargar();
      else pestana.value = 'resumen';
    },
  );
  return { cierre, cargando, fallo };
}
