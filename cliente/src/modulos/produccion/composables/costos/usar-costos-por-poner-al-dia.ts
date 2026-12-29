import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCostos, type CostosPorPonerAlDia } from '../../servicios/costos.api';
import { usarDeshacer } from './usar-deshacer';
import { usarPonerAlDia } from './usar-poner-al-dia';

const SIN_COSTOS: CostosPorPonerAlDia = { pendientes: [], actualizaciones: [], veTodasLasBodegas: false };

/** Lo pendiente, «Poner al día» y lo ya puesto. */
export function usarCostosPorPonerAlDia() {
  const carga = usarCarga(() => apiCostos.consultar(), SIN_COSTOS, 'No se pudieron traer los costos.');
  const tienePermiso = usarSesion().puede('produccion.costos.actualizar');
  const puedeActualizar = computed(() => tienePermiso && carga.datos.value.veTodasLasBodegas);
  const faltanBodegas = computed(() => tienePermiso && !carga.cargando.value && !carga.datos.value.veTodasLasBodegas);
  const puesta = usarPonerAlDia(() => carga.datos.value.pendientes, carga.cargar);
  return { ...carga, puedeActualizar, faltanBodegas, ...puesta, ...usarDeshacer(carga.cargar) };
}
