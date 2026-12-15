import { computed, reactive, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCargosDeDepreciacion, type CargoDeDepreciacion } from '../../servicios/cargos-de-depreciacion.api';
import { usarOpcionesDeFiltros } from '../aplicaciones/usar-aplicaciones';
import { primerDiaDelMes } from './edicion-de-cargos';
import { usarAnulacionDeCargo } from './usar-anulacion-de-cargo';
import { usarCargaDeDepreciacion } from './usar-carga-de-depreciacion';

const SIN_CARGOS: CargoDeDepreciacion[] = [];

/** Los filtros de la lista: localidad y mes («2026-11»). */
export interface FiltrosDeLaListaDeCargos {
  localidadId: string | null;
  mes: string;
}

const SIN_FILTROS: FiltrosDeLaListaDeCargos = { localidadId: null, mes: '' };

/** Los cargos con sus filtros, la ventana de cargar la depreciación del mes y la de anular. */
export function usarCargos() {
  const filtros = reactive<FiltrosDeLaListaDeCargos>({ ...SIN_FILTROS });
  const { datos, cargando, cargar } = usarCarga(
    () => apiCargosDeDepreciacion.listar({ localidadId: filtros.localidadId, mes: primerDiaDelMes(filtros.mes) }),
    SIN_CARGOS,
    'No se pudieron cargar los cargos por depreciación.',
  );
  watch(filtros, () => void cargar());
  const hayFiltros = computed(() => !!filtros.localidadId || !!filtros.mes);

  return {
    opcionesDeLocalidad: usarOpcionesDeFiltros(false).opcionesDeLocalidad,
    filtros,
    registros: datos,
    cargando,
    hayFiltros,
    limpiar: () => Object.assign(filtros, { ...SIN_FILTROS }),
    carga: usarCargaDeDepreciacion(cargar),
    anulacion: usarAnulacionDeCargo(cargar),
  };
}
