import { ref, watch, type Ref } from 'vue';
import { apiExistencias } from '../../servicios/existencias.api';
import { sumarDecimales } from '../compartido/cantidades';
import type { EdicionDeDeterioro } from './edicion-de-deterioro';

/**
 * Al elegir el artículo trae su existencia actual en la empresa y, si la cantidad sigue vacía, la propone. Es solo una
 * ayuda (el servidor exige la existencia a la fecha del cierre): si falla, el usuario escribe la cantidad.
 */
export function usarExistenciaSugerida(edicion: Ref<EdicionDeDeterioro>) {
  const existenciaActual = ref<string | null>(null);
  watch(
    () => edicion.value.articuloId,
    async (articuloId) => {
      existenciaActual.value = null;
      if (!articuloId) return;
      try {
        const existencias = await apiExistencias.listar({ articuloId });
        if (articuloId !== edicion.value.articuloId) return;
        const cantidades = existencias.map((existencia) => existencia.cantidad);
        existenciaActual.value = sumarDecimales(cantidades, 4) ?? '0';
        if (!edicion.value.cantidadEvaluada) edicion.value.cantidadEvaluada = existenciaActual.value;
      } catch {
        // Sin la ayuda, se escribe la cantidad.
      }
    },
  );
  return existenciaActual;
}
