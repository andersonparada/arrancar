import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';

/** Un botón de una sola pulsación: marca que está ocupado y dice el error. */
export function usarAccion(accion: () => Promise<void>) {
  const avisos = usarAvisos();
  const ocupado = ref(false);

  async function hacer(): Promise<void> {
    ocupado.value = true;
    try {
      await accion();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo hacer.');
    } finally {
      ocupado.value = false;
    }
  }

  return { ocupado, hacer };
}
