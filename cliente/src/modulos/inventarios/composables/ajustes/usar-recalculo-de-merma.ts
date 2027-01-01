import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiAjustes, type Ajuste } from '../../servicios/ajustes.api';

/** Vuelve a calcular la merma de un ajuste que espera: el servidor solo puede bajarla. */
export function usarRecalculoDeMerma(ajusteId: string, ajuste: Ref<Ajuste | null>) {
  const avisos = usarAvisos();
  const recalculando = ref(false);

  async function recalcular(): Promise<void> {
    if (recalculando.value) return;
    recalculando.value = true;
    try {
      ajuste.value = await apiAjustes.recalcularMerma(ajusteId);
      avisos.exito('Merma calculada de nuevo. Revise las líneas antes de aprobar.');
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo volver a calcular la merma.');
    } finally {
      recalculando.value = false;
    }
  }

  return { recalculando, recalcular };
}
