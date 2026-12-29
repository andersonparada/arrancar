import { computed, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCostos } from '../../servicios/costos.api';

/** Las empresas donde se eligió «Contestar después»: mientras no se recargue la página, solo queda el aviso corto. */
const pospuestas = reactive(new Set<string>());

/** «Contestar después» y su regreso. */
function posposicion(empresaId: string) {
  return {
    pospuesta: computed(() => pospuestas.has(empresaId)),
    despues: () => pospuestas.add(empresaId),
    retomar: () => pospuestas.delete(empresaId),
  };
}

/** La pregunta inicial de sueldos y gas, solo para quien puede contestarla. */
export function usarPreguntaDeCostos() {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const empresaId = sesion.empresa?.id ?? '';
  const puede = sesion.puede('produccion.costos.actualizar');
  const obtener = async () => (puede ? (await apiCostos.pregunta()).preguntar : false);
  const { datos: pendiente } = usarCarga(obtener, false, 'No se pudo revisar si falta contestar algo de los costos.');
  const enviando = ref(false);

  async function contestar(incluir: boolean): Promise<void> {
    enviando.value = true;
    try {
      await apiCostos.contestar(incluir);
      pendiente.value = false;
      await sesion.cargar(); // las recetas piden según la respuesta
      avisos.exito('Respuesta guardada. Vale para los lotes nuevos.');
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo guardar la respuesta.');
    } finally {
      enviando.value = false;
    }
  }

  return { pendiente, enviando, contestar, ...posposicion(empresaId) };
}
