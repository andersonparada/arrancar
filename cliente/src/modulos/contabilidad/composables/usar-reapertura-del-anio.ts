import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiEjercicios, type ReversaDelAnio } from '../servicios/ejercicios.api';

/** Reabrir el año con su motivo, y recordar las reversas que quedaron en el año siguiente. */
export function usarReaperturaDelAnio(ejercicio: Ref<number>, alReabrir: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);
  const motivo = ref('');
  const reversas = ref<ReversaDelAnio[]>([]);
  watch(ejercicio, () => (reversas.value = []));

  const pedir = (): void => {
    [errores.value, motivo.value, abierta.value] = [{}, '', true];
  };

  async function guardar(): Promise<void> {
    if (!motivo.value.trim()) {
      errores.value = { motivo: 'Escriba el motivo: queda registrado en la auditoría.' };
      return;
    }
    const salio = await enviar(async () => {
      reversas.value = (await apiEjercicios.reabrir(ejercicio.value, motivo.value.trim())).reversasEnAjustes;
    });
    if (!salio) return;
    abierta.value = false;
    usarAvisos().exito(`El año ${ejercicio.value} quedó reabierto.`);
    await alReabrir();
  }

  const cerrar = (): void => void (abierta.value = false);
  return { abierta, motivo, reversas, enviando, errores, pedir, guardar, cerrar };
}
