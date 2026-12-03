import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { AutorizacionCancelada } from './usar-autorizacion';

interface OpcionesDeLaVentana<Edicion, Respuesta> {
  /** La edición con la que se abre la ventana, siempre nueva. */
  inicial: () => Edicion;
  /** Lo que falta escribir, por campo: si hay algo, no se envía y se muestra en los campos. */
  validar?: (edicion: Edicion) => Record<string, string>;
  /** Lo que se pide al servidor con lo escrito. */
  enviar: (edicion: Edicion) => Promise<Respuesta>;
  /** El aviso de éxito; puede depender de la respuesta. */
  exito: string | ((respuesta: Respuesta) => string);
  /** Qué hacer al terminar bien (recargar la pantalla). */
  alTerminar: (respuesta: Respuesta) => unknown;
}

interface EstadoDeLaVentana<Edicion> {
  edicion: Ref<Edicion>;
  abierta: Ref<boolean>;
  errores: Ref<Record<string, string>>;
  enviar: ReturnType<typeof usarFormulario>['enviar'];
}

/** Envía lo escrito; si otra persona no autorizó, no es un error: la ventana sigue abierta y sin aviso. */
async function enviarSinRuido<Respuesta>(
  enviar: ReturnType<typeof usarFormulario>['enviar'],
  accion: () => Promise<Respuesta>,
): Promise<{ bien: boolean; respuesta?: Respuesta }> {
  const resultado: { bien: boolean; respuesta?: Respuesta } = { bien: false };
  await enviar(async () => {
    try {
      resultado.respuesta = await accion();
      resultado.bien = true;
    } catch (error) {
      if (!(error instanceof AutorizacionCancelada)) throw error;
    }
  });
  return resultado;
}

/** Valida, envía, avisa y cierra; si algo falla, deja los errores en sus campos y la ventana abierta. */
function crearGuardado<Edicion, Respuesta>(
  opciones: OpcionesDeLaVentana<Edicion, Respuesta>,
  estado: EstadoDeLaVentana<Edicion>,
) {
  const avisos = usarAvisos();
  return async function guardar(): Promise<void> {
    const faltantes = opciones.validar?.(estado.edicion.value) ?? {};
    if (Object.keys(faltantes).length > 0) {
      estado.errores.value = faltantes;
      return;
    }
    const { bien, respuesta } = await enviarSinRuido(estado.enviar, () => opciones.enviar(estado.edicion.value));
    if (!bien) return;
    const { exito } = opciones;
    avisos.exito(typeof exito === 'function' ? exito(respuesta as Respuesta) : exito);
    estado.abierta.value = false;
    await opciones.alTerminar(respuesta as Respuesta);
  };
}

/**
 * Una ventana que pide datos y los envía: se abre con una edición nueva (o la que se le dé), reparte los errores por
 * campo, avisa si salió bien y se cierra. Si falla, queda abierta con los errores en sus campos.
 */
export function usarVentanaDeAccion<Edicion extends object, Respuesta>(
  opciones: OpcionesDeLaVentana<Edicion, Respuesta>,
) {
  const { enviando, errores, enviar } = usarFormulario();
  const abierta = ref(false);
  const edicion = ref(opciones.inicial()) as Ref<Edicion>;
  const guardar = crearGuardado(opciones, { edicion, abierta, errores, enviar });

  function abrir(inicial?: Edicion): void {
    edicion.value = inicial ?? opciones.inicial();
    errores.value = {};
    abierta.value = true;
  }

  return { abierta, edicion, errores, enviando, abrir, guardar, cerrar: () => (abierta.value = false) };
}
