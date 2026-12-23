import { ref, watch, type Ref } from 'vue';
import { apiContratosParaRenta, type LoteDeContrato } from '../../servicios/contratos-en-especie.api';

/**
 * Las divisiones del contrato elegido. Si no se pueden traer, se sigue con las parcelas escritas: solo se ofrecen menos
 * siembras, y el servidor valida igual.
 */
export function usarLotesDelContrato(contratoId: () => string | null) {
  const lotes: Ref<LoteDeContrato[]> = ref([]);
  watch(contratoId, async (id) => {
    lotes.value = [];
    if (!id) return;
    const traidos = await apiContratosParaRenta.lotes(id).catch(() => []);
    if (contratoId() === id) lotes.value = traidos;
  });
  return lotes;
}
