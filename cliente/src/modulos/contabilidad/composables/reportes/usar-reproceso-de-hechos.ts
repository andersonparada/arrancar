import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiHechos } from '../../servicios/hechos.api';
import { mensajeDeFallo } from './filtros-de-reporte';
import { resumenDeReproceso } from './hechos-sin-partida';

/** «Volver a procesar»: lo pide, cuenta cómo quedó y deja que la pantalla traiga de nuevo la lista. */
export function usarReprocesoDeHechos(alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const procesando = ref(false);
  const resumen = ref('');

  async function reprocesar(): Promise<void> {
    if (procesando.value) return;
    procesando.value = true;
    resumen.value = '';
    avisos.cerrarErrores();
    try {
      resumen.value = resumenDeReproceso(await apiHechos.reprocesar());
      await alTerminar();
    } catch (error) {
      avisos.error(mensajeDeFallo(error));
    } finally {
      procesando.value = false;
    }
  }

  return { procesando, resumen, reprocesar };
}
