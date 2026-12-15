import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiPuestos, type Puesto } from '../../servicios/puestos.api';
import { SIN_FILTROS, filtrarPuestos, type FiltrosDePuestos } from './filtros-de-puestos';

const SIN_REGISTROS: Puesto[] = [];

/**
 * Los puestos de la empresa: listarlos con filtros y llevarlos a Excel. El Excel de puestos lleva salarios, así que
 * sus botones solo se ofrecen con `planilla.montos.ver` (`verMontos`).
 */
export function usarPuestos() {
  const sesion = usarSesion();
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiPuestos.listar(), SIN_REGISTROS, 'No se pudieron cargar los puestos.');
  const filtros = ref<FiltrosDePuestos>({ ...SIN_FILTROS });
  const visibles = computed(() => filtrarPuestos(registros.value, filtros.value));
  const intercambio = usarIntercambio(apiPuestos.intercambio, cargar);
  const verMontos = sesion.puede('planilla.montos.ver');

  return { registros, visibles, filtros, cargando, cargar, intercambio, verMontos };
}
