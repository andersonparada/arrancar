import { computed, ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCorrecciones, type Correccion } from '../../servicios/correcciones.api';

/** Las correcciones, las pendientes primero (así las manda el servidor). */
export function usarListaDeCorrecciones() {
  const soloPendientes = ref(true);
  const obtener = () => apiCorrecciones.listar(soloPendientes.value ? { estado: 'pedida' } : {});
  const { datos: registros, cargando, fallo, cargar } = usarCarga<Correccion[]>(obtener, [], 'No se pudieron traer.');
  watch(soloPendientes, cargar);
  const vacia = computed(() => !cargando.value && !fallo.value && !registros.value.length);
  return { soloPendientes, registros, cargando, vacia };
}
