import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiTrabajadores, type Trabajador } from '../../servicios/trabajadores.api';
import {
  SIN_FILTROS,
  contarIncompletos,
  filtrarTrabajadores,
  type FiltrosDeTrabajadores,
} from './filtros-de-trabajadores';

const SIN_REGISTROS: Trabajador[] = [];

/**
 * Los trabajadores de la empresa: listarlos con filtros (el de «datos incompletos» lo hace el servidor) y llevarlos a
 * Excel. El Excel lleva el salario de cada persona, así que exportar solo se ofrece con `planilla.montos.ver`.
 */
export function usarTrabajadores() {
  const filtros = ref<FiltrosDeTrabajadores>({ ...SIN_FILTROS });
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(
    () => apiTrabajadores.listar(filtros.value.soloIncompletos),
    SIN_REGISTROS,
    'No se pudieron cargar los trabajadores.',
  );
  watch(() => filtros.value.soloIncompletos, cargar);

  return {
    registros,
    filtros,
    cargando,
    cargar,
    visibles: computed(() => filtrarTrabajadores(registros.value, filtros.value)),
    incompletos: computed(() => contarIncompletos(registros.value)),
    intercambio: usarIntercambio(apiTrabajadores.intercambio, cargar),
    verMontos: usarSesion().puede('planilla.montos.ver'),
  };
}
