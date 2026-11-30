import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDocumentos, type Documento } from '../../servicios/documentos.api';
import { usarBodegasYCategoriasDeFiltro } from '../compartido/usar-bodegas-y-categorias';
import {
  filtrosDeLaConsulta,
  hayFiltrosDeTraslados,
  SIN_FILTROS_DE_TRASLADOS,
  type FiltrosDeLaListaDeTraslados,
} from './filtros-de-traslados';
import { usarRecepcionDeTraslado } from './usar-recepcion-de-traslado';

/**
 * Los traslados (una fila por traslado: su salida) con sus filtros. Abre en «En tránsito», lo que falta recibir, y
 * deja recibir desde la misma lista, sin pasar por la ficha.
 */
export function usarListaDeTraslados() {
  const filtros = reactive<FiltrosDeLaListaDeTraslados>({ ...SIN_FILTROS_DE_TRASLADOS });
  const {
    datos: traslados,
    cargando,
    cargar,
  } = usarCarga(
    () => apiDocumentos.listar(filtrosDeLaConsulta(filtros)),
    [] as Documento[],
    'No se pudieron cargar los traslados.',
  );
  watch(filtros, cargar);
  const referencias = usarBodegasYCategoriasDeFiltro();
  const recepcion = usarRecepcionDeTraslado(cargar);

  return {
    filtros,
    traslados,
    cargando,
    referencias,
    recepcion,
    hayFiltros: computed(() => hayFiltrosDeTraslados(filtros)),
    limpiar: () => Object.assign(filtros, SIN_FILTROS_DE_TRASLADOS),
  };
}
