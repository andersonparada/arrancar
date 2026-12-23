import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAjustes, type Ajuste, type FiltrosDeAjustes } from '../../servicios/ajustes.api';
import { filtrosSinVacios } from '../compartido/opciones-de-filtro';
import { usarBodegasYCategoriasDeFiltro } from '../compartido/usar-bodegas-y-categorias';

/** Lo que el usuario elige para filtrar; vacío o `null` es «todos». */
export interface FiltrosDeLaListaDeAjustes {
  estado: string | null;
  bodegaId: string | null;
  /** `pendiente`: solo los que tienen un faltante sin factura ni respuesta. */
  factura: string | null;
  desde: string;
  hasta: string;
}

const SIN_FILTROS: FiltrosDeLaListaDeAjustes = {
  estado: 'por_aprobar',
  bodegaId: null,
  factura: null,
  desde: '',
  hasta: '',
};
const TODOS: FiltrosDeLaListaDeAjustes = { ...SIN_FILTROS, estado: null };

/** Lo pendiente de factura solo existe en lo aprobado: el filtro de estado estorbaría. */
function soltarElEstadoAlPedirPendientes(filtros: FiltrosDeLaListaDeAjustes): void {
  watch(
    () => filtros.factura,
    (factura) => {
      if (factura) filtros.estado = null;
    },
  );
}

/**
 * Los ajustes con sus filtros. Se abre en «Por aprobar»: es lo que quien aprueba viene a resolver; un clic en
 * «Quitar filtros» muestra todos.
 */
export function usarListaDeAjustes() {
  const filtros = reactive<FiltrosDeLaListaDeAjustes>({ ...SIN_FILTROS });
  const {
    datos: ajustes,
    cargando,
    cargar,
  } = usarCarga(
    () => apiAjustes.listar(filtrosSinVacios(filtros) as FiltrosDeAjustes),
    [] as Ajuste[],
    'No se pudieron cargar los ajustes.',
  );
  watch(filtros, cargar);
  soltarElEstadoAlPedirPendientes(filtros);
  const referencias = usarBodegasYCategoriasDeFiltro();

  return {
    filtros,
    ajustes,
    cargando,
    referencias,
    hayFiltros: computed(() => Object.values(filtros).some((valor) => valor)),
    limpiar: () => Object.assign(filtros, TODOS),
  };
}
