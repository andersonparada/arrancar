import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCostos, type PuestaAlDiaHecha } from '../../servicios/costos.api';

/** Deshacer una puesta al día, con su motivo. */
export function usarDeshacer(alDeshacer: () => Promise<void>) {
  const avisos = usarAvisos();
  const porDeshacer = ref<PuestaAlDiaHecha | null>(null);
  const motivo = ref('');
  const { enviando: deshaciendo, errores, enviar } = usarFormulario();

  function pedirDeshacer(puesta: PuestaAlDiaHecha): void {
    motivo.value = '';
    errores.value = {};
    porDeshacer.value = puesta;
  }

  async function deshacer(): Promise<void> {
    const escrito = motivo.value.trim();
    if (!escrito) {
      errores.value = { motivo: 'Escriba por qué la deshace.' };
      return;
    }
    const hecho = await enviar(() => apiCostos.deshacer(porDeshacer.value!.id, escrito));
    if (!hecho) return;
    porDeshacer.value = null;
    avisos.exito('Puesta al día deshecha: esos costos vuelven a quedar pendientes.');
    await alDeshacer();
  }

  return { porDeshacer, motivo, deshaciendo, errores, pedirDeshacer, deshacer };
}
