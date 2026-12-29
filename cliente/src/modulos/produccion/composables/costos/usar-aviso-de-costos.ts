import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCostos } from '../../servicios/costos.api';
import { fraseDePendientes } from './costos-por-poner-al-dia';

/** La frase de lo pendiente, o `null`; sin permiso de ver costos no se pregunta nada. */
export function usarAvisoDeCostos() {
  const puede = usarSesion().puede('produccion.costos.ver');
  const obtener = async () => (puede ? (await apiCostos.consultar()).pendientes.length : 0);
  const { datos } = usarCarga(obtener, 0, 'No se pudo revisar si hay costos por poner al día.');
  return computed(() => (datos.value ? fraseDePendientes(datos.value) : null));
}
