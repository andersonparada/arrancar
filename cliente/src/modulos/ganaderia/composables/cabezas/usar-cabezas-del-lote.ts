import { computed, onMounted, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCabezas, type LibroDeLote } from '../../servicios/cabezas.api';
import type { Lote } from '../../servicios/lotes.api';

const VACIO: LibroDeLote = { movimientos: [], saldos: [], mortalidad: { entradas: 0, muertes: 0, porcentaje: null } };

export type VentanaDeCabezas = 'entrada' | 'paso' | 'traslado' | 'aplicacion';

/** El libro de cabezas de un lote y cuál de sus ventanas está abierta. */
export function usarCabezasDelLote(lote: () => Lote, recargarFicha: () => Promise<void>) {
  const { datos: libro, cargar } = usarCarga<LibroDeLote>(
    () => apiCabezas.libro(lote().id),
    VACIO,
    'No se pudo cargar el libro de cabezas.',
  );
  const ventana = ref<VentanaDeCabezas | null>(null);
  onMounted(() => (ventana.value = null));
  watch(() => lote().cabezas, cargar);

  async function alGuardar(): Promise<void> {
    ventana.value = null;
    await Promise.all([recargarFicha(), cargar()]);
  }

  return {
    libro,
    ventana,
    alGuardar,
    /** Del más reciente al más antiguo. */
    movimientos: computed(() => [...libro.value.movimientos].reverse()),
  };
}
