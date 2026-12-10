import { computed, reactive } from 'vue';
import { usarCatalogosDeCultivos } from './usar-catalogos-de-cultivos';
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
  const catalogos = usarCatalogosDeCultivos();
  return {
    filtros,
    hayFiltros: computed(() => filtros.localidadId !== null || filtros.estado !== null),
    opcionesDeLocalidad: computed(() => [
      { valor: null, texto: 'Todas las localidades' },
      ...opcionesDeLocalidades(catalogos.value.localidades).slice(1),
    ]),
    limpiar: () => Object.assign(filtros, { localidadId: null, estado: null }),
  };
}
