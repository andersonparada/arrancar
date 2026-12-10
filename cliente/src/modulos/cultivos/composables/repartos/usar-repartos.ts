import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiRepartos, type FiltrosDeRepartos, type Reparto } from '../../servicios/repartos.api';
import { usarOpcionesDeFiltros } from '../aplicaciones/usar-aplicaciones';
import { usarAnulacionDeReparto } from './usar-anulacion-de-reparto';
import { usarReparto } from './usar-reparto';

const SIN_REPARTOS: Reparto[] = [];
const SIN_FILTROS = { localidadId: null, desde: null, hasta: null };

/** Los repartos con sus filtros (localidad y fechas), la ventana de repartir y la de anular. */
export function usarRepartos() {
  const filtros = reactive<FiltrosDeRepartos>({ ...SIN_FILTROS });
  const { datos, cargando, cargar } = usarCarga(
    () => apiRepartos.listar(filtros),
    SIN_REPARTOS,
    'No se pudieron cargar los repartos.',
  );
  watch(filtros, () => void cargar());
  const hayFiltros = computed(() => Object.values(filtros).some(Boolean));
  const limpiar = () => Object.assign(filtros, { ...SIN_FILTROS });
  const reparto = usarReparto(cargar);

  return {
    opcionesDeLocalidad: usarOpcionesDeFiltros(false).opcionesDeLocalidad,
    filtros,
    registros: datos,
    cargando,
    hayFiltros,
    limpiar,
    reparto,
    anulacion: usarAnulacionDeReparto(cargar),
  };
}
