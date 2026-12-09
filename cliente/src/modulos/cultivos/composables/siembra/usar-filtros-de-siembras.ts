import { computed, reactive } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiReferenciasDeSiembra, type LocalidadParaElegir } from '../../servicios/referencias-de-siembra.api';
import { opcionesDeLocalidades } from './opciones-de-siembra';

/** Lo que acota las listas de plantaciones y de ciclos. */
export interface FiltrosDeLaLista<Estado extends string> {
  localidadId: string | null;
  estado: Estado | null;
}

/**
 * Los filtros de una lista (localidad y estado), con las localidades para elegir. Si el usuario no ve localidades, el
 * filtro queda sin opciones en vez de fallar: la lista sigue sirviendo.
 */
export function usarFiltrosDeSiembras<Estado extends string>() {
  const filtros = reactive<FiltrosDeLaLista<Estado>>({ localidadId: null, estado: null });
  const { datos: localidades } = usarCarga(
    () => apiReferenciasDeSiembra.localidades().catch(() => []),
    [] as LocalidadParaElegir[],
    'No se pudieron cargar las localidades.',
  );
  return {
    filtros,
    hayFiltros: computed(() => filtros.localidadId !== null || filtros.estado !== null),
    opcionesDeLocalidad: computed(() => [
      { valor: null, texto: 'Todas las localidades' },
      ...opcionesDeLocalidades(localidades.value).slice(1),
    ]),
    limpiar: () => Object.assign(filtros, { localidadId: null, estado: null }),
  };
}
