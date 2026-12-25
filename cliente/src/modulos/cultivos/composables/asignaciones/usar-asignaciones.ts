import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAsignaciones, type Asignacion, type FiltrosDeAsignaciones } from '../../servicios/asignaciones.api';
import { usarComprasYaContadas } from '../ya-contado/usar-compras-ya-contadas';
import { usarOpcionesDeFiltros } from '../aplicaciones/usar-aplicaciones';
import { usarAnulacionDeAsignacion } from './usar-anulacion-de-asignacion';

const SIN_ASIGNACIONES: Asignacion[] = [];
const SIN_FILTROS = { cicloId: null, localidadId: null, desde: null, hasta: null };

/** Las asignaciones con sus filtros (ciclo, localidad y fechas) y su anulación. */
export function usarAsignaciones() {
  const filtros = reactive<FiltrosDeAsignaciones>({ ...SIN_FILTROS });
  const { datos, cargando, cargar } = usarCarga(
    () => apiAsignaciones.listar(filtros),
    SIN_ASIGNACIONES,
    'No se pudieron cargar las asignaciones.',
  );
  const contadas = usarComprasYaContadas(() => filtros);
  watch(filtros, () => void Promise.all([cargar(), contadas?.cargar()]));
  const hayFiltros = computed(() => Object.values(filtros).some(Boolean));
  const limpiar = () => Object.assign(filtros, { ...SIN_FILTROS });

  return {
    ...usarOpcionesDeFiltros(true),
    filtros,
    registros: datos,
    cargando,
    hayFiltros,
    limpiar,
    contadas,
    anulacion: usarAnulacionDeAsignacion(cargar),
  };
}
