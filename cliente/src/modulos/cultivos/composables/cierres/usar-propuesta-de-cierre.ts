import { computed, onScopeDispose, ref, watch, type Ref } from 'vue';
import type { PropuestaDeCierre } from '../../servicios/cierres.api';
import { apiCierres } from '../../servicios/cierres.api';
import type { Ciclo } from '../../servicios/ciclos.api';
import { propuestaVigente, solicitudParaProponer } from './confirmacion-del-cierre';
import { datoQueFalta, type DatoQueFalta } from './dato-que-falta';
import type { EdicionDeCierre } from './edicion-de-cierre';

const ESPERA_DE_LA_PROPUESTA_MS = 500;

/** Lo que sale mal al calcular la propuesta; si el error pide un dato de la ventana, se ofrece su campo. */
function usarFalloDeLaPropuesta(calculadaPara: Ref<string | null>) {
  const falloDeLaPropuesta = ref('');
  /** El dato que el último error pidió; se queda hasta que la propuesta se calcula, para que el campo no se vaya a media cifra. */
  const pedido = ref<DatoQueFalta | null>(null);
  const alCalcular = () => {
    falloDeLaPropuesta.value = '';
    pedido.value = null;
  };
  /**
   * La propuesta anterior se queda a la vista (en ella están los campos con que se corrige el error), pero ya no vale
   * para confirmar.
   */
  function alFallar(error: unknown): void {
    calculadaPara.value = null;
    falloDeLaPropuesta.value = error instanceof Error ? error.message : 'No se pudo calcular.';
    pedido.value = datoQueFalta(error) ?? pedido.value;
  }
  return { falloDeLaPropuesta, pedido, alCalcular, alFallar };
}

/** Pide la propuesta del cierre al servidor, descarta las respuestas que llegan viejas y anota con qué se calculó. */
function usarPedidoDeLaPropuesta(ciclo: Ref<Ciclo | null>, edicion: Ref<EdicionDeCierre>) {
  const propuesta = ref<PropuestaDeCierre | null>(null);
  const calculadaPara = ref<string | null>(null);
  const enCurso = ref(false);
  const { falloDeLaPropuesta, pedido, alCalcular, alFallar } = usarFalloDeLaPropuesta(calculadaPara);
  let turno = 0;

  async function pedir(): Promise<void> {
    if (!ciclo.value || !edicion.value.abierta) return;
    const mio = ++turno;
    const solicitud = solicitudParaProponer(edicion.value, propuesta.value);
    enCurso.value = true;
    try {
      const respuesta = await apiCierres.proponer(ciclo.value.id, solicitud);
      if (mio !== turno) return;
      propuesta.value = respuesta;
      calculadaPara.value = JSON.stringify(solicitud);
      alCalcular();
    } catch (error) {
      if (mio === turno) alFallar(error);
    } finally {
      if (mio === turno) enCurso.value = false;
    }
  }
  return { propuesta, calculadaPara, enCurso, falloDeLaPropuesta, pedido, pedir };
}

/**
 * La espera antes de recalcular: cada cambio de la edición programa un recálculo y `esperando` dice que hay uno en camino.
 * Al abrir la ventana `abrir` reemplaza la edición entera: eso no es un cambio del operador y no pide otra propuesta.
 */
function usarEsperaDeLaPropuesta(edicion: Ref<EdicionDeCierre>, pedir: () => Promise<void>) {
  const esperando = ref(false);
  let espera: ReturnType<typeof setTimeout> | undefined;
  let reemplazoPropio = false;
  const programar = () => {
    clearTimeout(espera);
    esperando.value = edicion.value.abierta;
    if (esperando.value)
      espera = setTimeout(() => ((esperando.value = false), void pedir()), ESPERA_DE_LA_PROPUESTA_MS);
  };
  watch(
    () => edicion.value,
    () => (reemplazoPropio ? (reemplazoPropio = false) : programar()),
    { deep: true },
  );
  /** Pide la propuesta ya, una sola vez, para la edición que `abrir` acaba de poner. */
  const pedirAlAbrir = () => {
    clearTimeout(espera);
    [esperando.value, reemplazoPropio] = [false, true];
    void pedir();
  };
  onScopeDispose(() => clearTimeout(espera));
  return { esperando, pedirAlAbrir };
}

/**
 * Recalcula la propuesta un momento después de cada cambio (sin saturar al servidor). Mientras hay un recálculo esperando
 * o en curso, `calculando` es verdadero y `vigente` falso: no se puede confirmar una propuesta que ya no corresponde.
 */
export function usarPropuestaDeCierre(ciclo: Ref<Ciclo | null>, edicion: Ref<EdicionDeCierre>) {
  const pedido = usarPedidoDeLaPropuesta(ciclo, edicion);
  const { esperando, pedirAlAbrir } = usarEsperaDeLaPropuesta(edicion, pedido.pedir);
  const calculando = computed(() => esperando.value || pedido.enCurso.value);
  const vigente = computed(() =>
    propuestaVigente({
      ...{ edicion: edicion.value, propuesta: pedido.propuesta.value },
      ...{ calculadaPara: pedido.calculadaPara.value, ocupado: calculando.value },
    }),
  );
  return { ...pedido, calculando, vigente, pedirAlAbrir };
}
