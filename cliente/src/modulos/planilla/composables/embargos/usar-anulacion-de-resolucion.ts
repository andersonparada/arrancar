import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEmbargos } from '../../servicios/embargos.api';
import type { PartesDeLaOrden } from './usar-registro-de-resolucion';

/** Anular una resolución que se escribió por error, con su motivo. */
export function usarAnulacionDeResolucion({ despues }: PartesDeLaOrden) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const anulando = ref<string | null>(null);
  const motivo = ref('');

  function empezar(id: string): void {
    errores.value = {};
    motivo.value = '';
    anulando.value = id;
  }

  async function anular(): Promise<void> {
    const id = anulando.value;
    if (!id) return;
    if (motivo.value.trim().length < 10) {
      errores.value = { motivo: 'Explique el motivo con al menos 10 letras.' };
      return;
    }
    if (!(await enviar(() => apiEmbargos.anularResolucion(id, motivo.value.trim())))) return;
    avisos.exito('Resolución anulada.');
    anulando.value = null;
    await despues();
  }

  const cancelar = () => (anulando.value = null);
  return { anulando, motivo, enviando, errores, empezar, anular, cancelar };
}
