import { ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiRecetas, type RecetaEnLista } from '../../servicios/recetas.api';

export function usarListaDeRecetas() {
  const incluirInactivas = ref(false);
  const obtener = () => apiRecetas.listar(incluirInactivas.value);
  const {
    datos: registros,
    cargando,
    fallo,
    cargar,
  } = usarCarga<RecetaEnLista[]>(obtener, [], 'No se pudieron traer las recetas.');
  watch(incluirInactivas, cargar);
  return { incluirInactivas, registros, cargando, fallo, intercambio: usarIntercambio(apiRecetas.intercambio, cargar) };
}
