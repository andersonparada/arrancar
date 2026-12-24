import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { opcionesDeCiclo } from './filtro-de-ciclo';

/** Los ciclos para elegir en el filtro de la rentabilidad. */
export function usarCiclosDelFiltro() {
  const { datos } = usarCarga<Ciclo[]>(() => apiCiclos.listar(), [], 'No se pudieron traer los ciclos.');
  return { opciones: computed(() => opcionesDeCiclo(datos.value)) };
}
