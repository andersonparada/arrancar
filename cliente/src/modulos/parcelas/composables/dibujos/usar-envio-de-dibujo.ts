import { onScopeDispose, ref } from 'vue';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDibujos, type NuevoDibujo } from '../../servicios/dibujos.api';

const CADA_CUANTO_REINTENTAR_MS = 30_000;

export const SIN_ENVIAR =
  'Todavía no se ha enviado. No cierre esta pantalla: se reintenta solo cuando vuelva la señal.';

const esFaltaDeSenal = (error: unknown): boolean =>
  !(error instanceof ErrorApi) || error.estado === 0 || error.estado >= 500;

/** Cada tanto se pregunta si el servidor responde, y entonces se vuelve a intentar. */
function crearReintento() {
  let reloj: ReturnType<typeof setInterval> | null = null;
  const dejar = (): void => {
    if (reloj !== null) clearInterval(reloj);
    reloj = null;
  };
  return {
    dejar,
    programar(accion: () => Promise<void>): void {
      dejar();
      reloj = setInterval(() => {
        void apiDibujos.hayServidor().then((hay) => (hay ? accion() : undefined));
      }, CADA_CUANTO_REINTENTAR_MS);
    },
  };
}

/** Envía el dibujo; sin señal lo deja pendiente y lo reintenta con la misma clave. */
export function usarEnvioDeDibujo(parcelaId: string, alGuardar: () => void) {
  const enviando = ref(false);
  const problema = ref<string | null>(null);
  const reintento = crearReintento();

  async function enviar(dibujo: NuevoDibujo): Promise<void> {
    if (enviando.value) return;
    enviando.value = true;
    try {
      await apiDibujos.registrar(parcelaId, dibujo);
      reintento.dejar();
      problema.value = null;
      alGuardar();
    } catch (error) {
      const sinSenal = esFaltaDeSenal(error);
      problema.value = sinSenal ? SIN_ENVIAR : (error as Error).message;
      if (sinSenal) reintento.programar(() => enviar(dibujo));
      else reintento.dejar();
    } finally {
      enviando.value = false;
    }
  }

  onScopeDispose(reintento.dejar);
  return { enviando, problema, enviar };
}
