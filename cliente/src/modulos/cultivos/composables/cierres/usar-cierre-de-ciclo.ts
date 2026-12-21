import { onScopeDispose, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiCierres, type PropuestaDeCierre, type ResultadoDeCierre } from '../../servicios/cierres.api';
import type { Ciclo } from '../../servicios/ciclos.api';
import { hoyEnIso } from '../siembra/fechas';
import { datoQueFalta, type DatoQueFalta } from './dato-que-falta';
import { cierreNuevo, faltaParaCerrar, solicitudDeCierre, type EdicionDeCierre } from './edicion-de-cierre';

const ESPERA_DE_LA_PROPUESTA_MS = 500;

/** Lo que sale mal al calcular la propuesta; si el error pide un dato de la ventana, se ofrece su campo. */
function usarFalloDeLaPropuesta(propuesta: Ref<PropuestaDeCierre | null>) {
  const falloDeLaPropuesta = ref('');
  /** El dato que el último error pidió; se queda hasta que la propuesta se calcula, para que el campo no se vaya a media cifra. */
  const pedido = ref<DatoQueFalta | null>(null);
  const alCalcular = () => {
    falloDeLaPropuesta.value = '';
    pedido.value = null;
  };
  /** Sin propuesta no se puede cerrar: hay que corregir lo que el error dice. */
  function alFallar(error: unknown): void {
    propuesta.value = null;
    falloDeLaPropuesta.value = error instanceof Error ? error.message : 'No se pudo calcular.';
    pedido.value = datoQueFalta(error) ?? pedido.value;
  }
  return { falloDeLaPropuesta, pedido, alCalcular, alFallar };
}

/** Pide la propuesta del cierre al servidor y descarta las respuestas que llegan viejas. */
function usarPedidoDeLaPropuesta(ciclo: Ref<Ciclo | null>, edicion: Ref<EdicionDeCierre>) {
  const propuesta = ref<PropuestaDeCierre | null>(null);
  const calculando = ref(false);
  const { falloDeLaPropuesta, pedido, alCalcular, alFallar } = usarFalloDeLaPropuesta(propuesta);
  let turno = 0;

  async function pedir(): Promise<void> {
    if (!ciclo.value || !edicion.value.abierta) return;
    const mio = ++turno;
    calculando.value = true;
    try {
      const respuesta = await apiCierres.proponer(ciclo.value.id, solicitudDeCierre(edicion.value));
      if (mio !== turno) return;
      propuesta.value = respuesta;
      alCalcular();
    } catch (error) {
      if (mio === turno) alFallar(error);
    } finally {
      if (mio === turno) calculando.value = false;
    }
  }
  return { propuesta, calculando, falloDeLaPropuesta, pedido, pedir };
}

/** Recalcula la propuesta un momento después de cada cambio (sin saturar al servidor). */
function usarPropuesta(ciclo: Ref<Ciclo | null>, edicion: Ref<EdicionDeCierre>) {
  const pedido = usarPedidoDeLaPropuesta(ciclo, edicion);
  let espera: ReturnType<typeof setTimeout> | undefined;
  const programar = () => {
    clearTimeout(espera);
    if (edicion.value.abierta) espera = setTimeout(() => void pedido.pedir(), ESPERA_DE_LA_PROPUESTA_MS);
  };
  watch(() => edicion.value, programar, { deep: true });
  onScopeDispose(() => clearTimeout(espera));
  return pedido;
}

/** Toma la fecha que el servidor sugiere cuando rechazó la pedida. */
function usarLaFechaSugerida(edicion: Ref<EdicionDeCierre>, propuesta: Ref<PropuestaDeCierre | null>): void {
  const sugerida = propuesta.value?.fechaSugerida;
  if (sugerida) Object.assign(edicion.value, { modo: 'otra', fecha: sugerida });
}

/** Confirmar el cierre: revisa lo que falta, lo manda y deja el resultado (con sus avisos) a la vista. */
function usarEnvioDelCierre(entrada: {
  ciclo: Ref<Ciclo | null>;
  edicion: Ref<EdicionDeCierre>;
  propuesta: Ref<PropuestaDeCierre | null>;
  recargar: () => Promise<void>;
}) {
  const { ciclo, edicion, propuesta, recargar } = entrada;
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const resultado = ref<ResultadoDeCierre | null>(null);

  async function guardar(): Promise<void> {
    if (!ciclo.value) return;
    const falta = faltaParaCerrar(edicion.value, propuesta.value);
    if (falta) return void (errores.value = { general: falta });
    const { id, nombre } = ciclo.value;
    const solicitud = solicitudDeCierre(edicion.value);
    if (!(await enviar(async () => (resultado.value = await apiCierres.cerrar(id, solicitud))))) return;
    avisos.exito(`Ciclo «${nombre}» cerrado el ${formatearFecha(resultado.value?.cierre.fecha ?? '')}.`);
    await recargar();
  }
  return { resultado, enviando, errores, guardar };
}

/** Cerrar el ciclo que se está viendo: elegir fecha, revisar la propuesta y confirmar. */
function usarCierre(ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) {
  const edicion = ref<EdicionDeCierre>({ ...cierreNuevo(hoyEnIso()), abierta: false });
  const calculo = usarPropuesta(ciclo, edicion);
  const envio = usarEnvioDelCierre({ ciclo, edicion, propuesta: calculo.propuesta, recargar });

  function abrir(): void {
    envio.errores.value = {};
    envio.resultado.value = null;
    calculo.propuesta.value = null;
    calculo.pedido.value = null;
    calculo.falloDeLaPropuesta.value = '';
    edicion.value = cierreNuevo(hoyEnIso());
    void calculo.pedir();
  }

  return {
    ...{ edicion, ...calculo, ...envio, abrir },
    usarFechaSugerida: () => usarLaFechaSugerida(edicion, calculo.propuesta),
    cerrar: () => (edicion.value.abierta = false),
  };
}

/** Lo escrito en la ventana de reabrir el ciclo. */
export interface EdicionDeReapertura {
  abierta: boolean;
  motivo: string;
}

/** Reabrir el ciclo cerrado con su motivo; la respuesta trae los avisos que el operador debe leer. */
function usarReapertura(ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeReapertura>({ abierta: false, motivo: '' });
  const resultado = ref<ResultadoDeCierre | null>(null);

  function abrir(): void {
    errores.value = {};
    resultado.value = null;
    edicion.value = { abierta: true, motivo: '' };
  }

  async function guardar(): Promise<void> {
    if (!ciclo.value) return;
    const { id, nombre } = ciclo.value;
    if (!(await enviar(async () => (resultado.value = await apiCierres.reabrir(id, edicion.value.motivo.trim())))))
      return;
    avisos.exito(`Ciclo «${nombre}» reabierto.`);
    await recargar();
  }

  return { edicion, resultado, enviando, errores, abrir, guardar, cerrar: () => (edicion.value.abierta = false) };
}

/** El cierre y la reapertura del ciclo que se está viendo; al salir bien recargan la ficha. */
export const usarAccionesDeCierre = (ciclo: Ref<Ciclo | null>, recargar: () => Promise<void>) => ({
  cierre: usarCierre(ciclo, recargar),
  reapertura: usarReapertura(ciclo, recargar),
});
