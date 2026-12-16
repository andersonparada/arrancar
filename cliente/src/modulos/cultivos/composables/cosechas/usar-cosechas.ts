import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCosechas, type Cosecha, type FiltrosDeCosechas } from '../../servicios/cosechas.api';
import { usarOpcionesDeFiltros } from '../aplicaciones/usar-aplicaciones';
import { usarAnulacionDeCosecha } from './usar-anulacion-de-cosecha';

const SIN_COSECHAS: Cosecha[] = [];
const SIN_FILTROS = { cicloId: null, localidadId: null, desde: null, hasta: null };

/**
 * Las cosechas con sus filtros (ciclo, localidad y fechas) y su anulación. Con `cicloFijo` la lista es la de ese ciclo
 * y el filtro de ciclo no se ofrece.
 */
export function usarCosechas(cicloFijo: string | null = null) {
  const filtros = reactive<FiltrosDeCosechas>({ ...SIN_FILTROS, cicloId: cicloFijo });
  const { datos, cargando, cargar } = usarCarga(
    () => apiCosechas.listar(filtros),
    SIN_COSECHAS,
    'No se pudieron cargar las cosechas.',
  );
  watch(filtros, () => void cargar());
  const hayFiltros = computed(
    () => [filtros.localidadId, filtros.desde, filtros.hasta].some(Boolean) || (!cicloFijo && !!filtros.cicloId),
  );
  const limpiar = () => Object.assign(filtros, { ...SIN_FILTROS, cicloId: cicloFijo });

  return {
    ...usarOpcionesDeFiltros(cicloFijo === null),
    filtros,
    registros: datos,
    cargando,
    cargar,
    hayFiltros,
    limpiar,
    anulacion: usarAnulacionDeCosecha(cargar),
  };
}
