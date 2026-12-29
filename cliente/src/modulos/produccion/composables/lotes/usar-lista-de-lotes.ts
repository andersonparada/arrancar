import { ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiLotes, type LoteEnLista } from '../../servicios/lotes.api';

export function usarListaDeLotes() {
  const estado = ref<'terminada' | 'anulada'>('terminada');
  const obtener = () => apiLotes.listar({ estado: estado.value });
  const {
    datos: registros,
    cargando,
    fallo,
    cargar,
  } = usarCarga<LoteEnLista[]>(obtener, [], 'No se pudieron traer los lotes.');
  watch(estado, cargar);
  return { estado, registros, cargando, fallo };
}
