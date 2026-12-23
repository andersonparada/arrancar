import { ref, type Ref } from 'vue';
import { apiContratosParaRenta, type LoteDeContrato } from '../../servicios/contratos-en-especie.api';

export type EstadoDeLotes = 'cargando' | 'fallo' | 'listo';

/**
 * Las divisiones del contrato elegido; se piden en cada apertura de la ventana. Mientras no estén en `listo`, lo que se
 * ofrece está incompleto y la pantalla no puede afirmar que no hay siembras. Solo cuenta la última petición.
 */
export function usarLotesDelContrato(pedir = (id: string) => apiContratosParaRenta.lotes(id)) {
  const lotes: Ref<LoteDeContrato[]> = ref([]);
  const estado = ref<EstadoDeLotes>('cargando');
  let ultima = 0;

  async function cargar(contratoId: string): Promise<void> {
    const peticion = (ultima += 1);
    lotes.value = [];
    estado.value = 'cargando';
    try {
      const traidos = await pedir(contratoId);
      if (peticion !== ultima) return;
      lotes.value = traidos;
      estado.value = 'listo';
    } catch {
      if (peticion === ultima) estado.value = 'fallo';
    }
  }

  return { lotes, estado, cargar };
}
