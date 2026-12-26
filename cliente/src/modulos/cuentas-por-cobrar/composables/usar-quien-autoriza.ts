import { ref, watch } from 'vue';
import { apiAutorizaciones, type QuienAutoriza } from '../servicios/autorizaciones.api';

/** Lo que dice la ventana mientras no se sabe quién puede autorizar, o si la consulta falla. */
export const SIN_SABER_QUIEN_AUTORIZA =
  'Pida a otra persona con permiso que escriba su usuario y contraseña. Si nadie más lo tiene, escriba los suyos.';

/** Nadie puede autorizar todavía (VU-P8): pedir usuario y contraseña no serviría de nada. */
export const estaBloqueada = (quien: QuienAutoriza | null): boolean => quien?.caso === 'bloqueada';

export interface PreguntaDeQuienAutoriza {
  cajaId: string;
  accion: string;
}

/**
 * Pregunta al servidor quién puede autorizar cada vez que cambia la pregunta (`null`: no hay qué preguntar).
 * Una respuesta que llega tarde, de una pregunta anterior, se descarta.
 */
export function usarQuienAutoriza(pregunta: () => PreguntaDeQuienAutoriza | null) {
  const quien = ref<QuienAutoriza | null>(null);
  let turno = 0;

  async function preguntar(actual: PreguntaDeQuienAutoriza | null): Promise<void> {
    const mio = ++turno;
    quien.value = null;
    if (!actual) return;
    const respuesta = await apiAutorizaciones.quienAutoriza(actual.cajaId, actual.accion).catch(() => null);
    if (mio === turno) quien.value = respuesta;
  }

  // Se compara por su texto: un objeto nuevo con lo mismo no vuelve a preguntar.
  watch(
    () => JSON.stringify(pregunta()),
    () => void preguntar(pregunta()),
    { immediate: true },
  );

  return quien;
}
