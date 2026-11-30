import { ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiConceptos, type Concepto } from '../../servicios/conceptos.api';

/**
 * El catálogo de conceptos, traído una sola vez la primera vez que `debeCargar` da verdadero (sin liberar reservados:
 * el servidor no recibe los módulos activos y rechaza todo concepto de sistema distinto del propuesto).
 */
export function usarConceptosBajoDemanda(debeCargar: () => boolean) {
  const avisos = usarAvisos();
  const conceptos = ref<Concepto[]>([]);
  let pedido = false;
  async function traer(): Promise<void> {
    pedido = true;
    try {
      conceptos.value = await apiConceptos.listar();
    } catch (error) {
      pedido = false;
      avisos.error(error instanceof Error ? error.message : 'No se pudieron cargar los conceptos.');
    }
  }
  watch(debeCargar, (cargar) => (cargar && !pedido ? traer() : undefined), { immediate: true });
  return conceptos;
}
