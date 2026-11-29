import { ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCuadre, type CuadreConLaSat } from '../../servicios/cuadre.api';
import { mesDe } from '../documentos/filtros-de-documentos';

/** El cuadre del mes escogido: se vuelve a pedir al cambiar el mes. */
export function usarCuadre() {
  const periodo = ref(mesDe(new Date()));
  const { datos, cargando, cargar } = usarCarga<CuadreConLaSat | null>(
    () => apiCuadre.obtener(periodo.value),
    null,
    'No se pudo cargar el cuadre.',
  );
  watch(periodo, cargar);
  return { periodo, cuadre: datos, cargando, recargar: cargar };
}
