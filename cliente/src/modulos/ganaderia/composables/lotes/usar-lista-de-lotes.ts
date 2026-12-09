import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiLotes, type EstadoDeLote, type FiltrosDeLotes, type Lote } from '../../servicios/lotes.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';

/** Lo que el operador eligió para ver los lotes; por omisión, los abiertos de todas las fincas. */
export interface FiltrosDeLaLista {
  localidadId: string | null;
  estado: EstadoDeLote | null;
}

/** Lo que se pide al servidor: solo lo que se eligió. */
export const consultaDeLotes = (filtros: FiltrosDeLaLista): FiltrosDeLotes => ({
  localidadId: filtros.localidadId ?? undefined,
  estado: filtros.estado ?? undefined,
});

/** Los lotes con el filtro de finca y de estado; al cambiar un filtro se vuelve a pedir la lista. */
export function usarListaDeLotes() {
  const filtros = reactive<FiltrosDeLaLista>({ localidadId: null, estado: 'abierto' });
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiLotes.listar(consultaDeLotes(filtros)), [] as Lote[], 'No se pudieron cargar los lotes.');
  watch(filtros, cargar);
  const catalogos = usarCatalogos(['ganaderia.lotes.ver']);

  return {
    filtros,
    registros,
    cargando,
    fincas: catalogos.fincas,
    hayFiltros: computed(() => filtros.localidadId !== null || filtros.estado !== 'abierto'),
    quitarFiltros: () => Object.assign(filtros, { localidadId: null, estado: 'abierto' }),
    intercambio: usarIntercambio(apiLotes.intercambio, cargar),
  };
}
