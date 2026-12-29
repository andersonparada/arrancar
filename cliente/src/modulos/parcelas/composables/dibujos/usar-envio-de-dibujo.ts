import { onScopeDispose, ref, watch, type Ref } from 'vue';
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

export interface AvisosDelEnvio {
  alGuardar: () => void;
  /** Llegó una versión que ya no es la de la pantalla: no se borra lo que hay en ella. */
  alGuardarAnterior: () => void;
}

/** Lo que se ve del envío y su reintento. `version` distingue la caminata de ahora de la que se mandó. */
function crearEstado() {
  const enviando = ref(false);
  const problema = ref<string | null>(null);
  const reintento = crearReintento();
  const estado = { enviando, problema, reintento, version: 0, dejar };

  /** La caminata cambió o se guardó: lo que estaba por enviarse ya no vale. */
  function dejar(): void {
    estado.version += 1;
    reintento.dejar();
    enviando.value = false;
    problema.value = null;
  }

  return estado;
}

function alFallar(estado: ReturnType<typeof crearEstado>, error: unknown, repetir: () => Promise<void>): void {
  const sinSenal = esFaltaDeSenal(error);
  estado.problema.value = sinSenal ? SIN_ENVIAR : (error as Error).message;
  if (!sinSenal) return estado.reintento.dejar();
  const propia = estado.version;
  estado.reintento.programar(() => (propia === estado.version ? repetir() : Promise.resolve()));
}

/**
 * Envía el dibujo; sin señal lo deja pendiente y lo reintenta con la misma clave. Cualquier cambio en `caminata`
 * detiene el reintento, y la respuesta de un envío anterior al cambio no borra nada.
 */
export function usarEnvioDeDibujo(parcelaId: string, caminata: Readonly<Ref<unknown>>, avisos: AvisosDelEnvio) {
  const estado = crearEstado();
  const { enviando, problema, dejar } = estado;

  async function enviar(dibujo: NuevoDibujo): Promise<void> {
    if (enviando.value) return;
    const propia = estado.version;
    enviando.value = true;
    try {
      await apiDibujos.registrar(parcelaId, dibujo);
      if (propia !== estado.version) return avisos.alGuardarAnterior();
      dejar();
      avisos.alGuardar();
    } catch (error) {
      if (propia === estado.version) alFallar(estado, error, () => enviar(dibujo));
    } finally {
      if (propia === estado.version) enviando.value = false;
    }
  }

  watch(caminata, dejar, { flush: 'sync' });
  onScopeDispose(dejar);
  return { enviando, problema, enviar, dejar };
}
