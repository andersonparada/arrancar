import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiCuadrillas, type Cuadrilla } from '../../servicios/cuadrillas.api';
import { SIN_FILTROS_DE_CUADRILLAS, filtrarCuadrillas, type FiltrosDeCuadrillas } from './detalles-de-cuadrilla';

const SIN_CUADRILLAS: Cuadrilla[] = [];

/** El catálogo de cuadrillas con sus filtros y su Excel (que lleva tarifas: pide ver montos). */
export function usarCuadrillas() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiCuadrillas.listar(), SIN_CUADRILLAS, 'No se pudieron cargar las cuadrillas.');
  const filtros = ref<FiltrosDeCuadrillas>({ ...SIN_FILTROS_DE_CUADRILLAS });
  const visibles = computed(() => filtrarCuadrillas(registros.value, filtros.value));
  const intercambio = usarIntercambio(apiCuadrillas.intercambio, cargar);
  const verMontos = usarSesion().puede('planilla.montos.ver');

  return { registros, visibles, filtros, cargando, intercambio, verMontos };
}
