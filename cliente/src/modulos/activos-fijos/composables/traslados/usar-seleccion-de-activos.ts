import { computed, ref, watch, type Ref } from 'vue';
import type { Activo } from '../../servicios/activos.api';
import {
  activosPorTrasladar,
  alternarSeleccion,
  alternarTodos,
  estanTodosElegidos,
  podarSeleccion,
} from './seleccion-de-activos';
import { usarTrasladoDeActivos } from './usar-traslado-de-activo';

/**
 * La selección de activos en la lista y el traslado de todos con una sola boleta. Al recargar la lista queda solo lo
 * que sigue a la vista; tras un traslado exitoso la selección se limpia. `recargar` vuelve a traer la lista.
 */
export function usarSeleccionDeActivos(registros: Ref<Activo[]>, recargar: () => Promise<void>) {
  const elegidos = ref<string[]>([]);
  const traslado = usarTrasladoDeActivos(async () => {
    elegidos.value = [];
    await recargar();
  });
  watch(registros, () => (elegidos.value = podarSeleccion(elegidos.value, registros.value)));

  return {
    elegidos,
    traslado,
    todosElegidos: computed(() => estanTodosElegidos(elegidos.value, registros.value)),
    alternar: (id: string): void => {
      elegidos.value = alternarSeleccion(elegidos.value, id);
    },
    alternarTodos: (): void => {
      elegidos.value = alternarTodos(elegidos.value, registros.value);
    },
    limpiar: (): void => {
      elegidos.value = [];
    },
    trasladar: (): Promise<void> => traslado.abrir(activosPorTrasladar(elegidos.value, registros.value)),
  };
}
