import { onScopeDispose, ref } from 'vue';
import { esquinaDeLecturas, type EsquinaLeida, type Lectura } from './captura';

const SIN_SENAL = 'No llegó una señal suficiente: espere a cielo abierto y vuelva a marcar.';
const SE_OCULTO = 'La pantalla se ocultó mientras marcaba: vuelva a marcar la esquina.';

/** La cuenta de los segundos quieto y las lecturas que llegan mientras tanto. */
function crearConteo(restan: { value: number }, alCumplirse: (lecturas: Lectura[]) => void) {
  let lecturas: Lectura[] = [];
  let reloj: ReturnType<typeof setInterval> | null = null;

  function parar(): void {
    if (reloj !== null) clearInterval(reloj);
    reloj = null;
    restan.value = 0;
  }

  function empezar(segundos: number): void {
    parar();
    lecturas = [];
    restan.value = segundos;
    reloj = setInterval(() => {
      restan.value -= 1;
      if (restan.value > 0) return;
      parar();
      alCumplirse(lecturas);
    }, 1000);
  }

  const recibir = (lectura: Lectura) => void (reloj !== null && lecturas.push(lectura));
  return { empezar, parar, recibir, contando: () => reloj !== null };
}

/** Si la página se oculta no llegan posiciones: se avisa a quien estaba marcando. */
function alOcultarse(accion: () => void): void {
  const oyente = () => {
    if (document.visibilityState === 'hidden') accion();
  };
  document.addEventListener('visibilitychange', oyente);
  onScopeDispose(() => document.removeEventListener('visibilitychange', oyente));
}

/** Marcar una esquina: se juntan las lecturas durante unos segundos quieto. */
export function usarMarcado(segundos: () => number, alTerminar: (esquina: EsquinaLeida) => void) {
  const restan = ref(0);
  const problema = ref<string | null>(null);
  const conteo = crearConteo(restan, (lecturas) => {
    const esquina = esquinaDeLecturas(lecturas);
    problema.value = esquina ? null : SIN_SENAL;
    if (!esquina) return;
    navigator.vibrate?.(200);
    alTerminar(esquina);
  });

  function cancelar(motivo: string | null = null): void {
    conteo.parar();
    problema.value = motivo;
  }

  alOcultarse(() => conteo.contando() && cancelar(SE_OCULTO));
  onScopeDispose(conteo.parar);
  const empezar = () => {
    problema.value = null;
    conteo.empezar(segundos());
  };

  return { restan, problema, empezar, cancelar: () => cancelar(), recibir: conteo.recibir };
}
