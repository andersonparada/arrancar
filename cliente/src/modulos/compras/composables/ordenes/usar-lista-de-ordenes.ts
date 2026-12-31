import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiOrdenes, type EstadoDeOrden, type OrdenResumen } from '../../servicios/ordenes.api';

export type FiltroDeEstado = EstadoDeOrden | 'todas';

export function usarListaDeOrdenes() {
  const { datos: todas, cargando } = usarCarga<OrdenResumen[]>(
    apiOrdenes.listar,
    [],
    'No se pudieron cargar las órdenes.',
  );
  const estado = ref<FiltroDeEstado>('todas');
  const registros = computed(() =>
    estado.value === 'todas' ? todas.value : todas.value.filter((orden) => orden.estado === estado.value),
  );
  return { todas, registros, estado, cargando };
}
