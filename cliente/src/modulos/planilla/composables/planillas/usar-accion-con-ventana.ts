import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';

interface OpcionesDeLaAccion<E extends { abierta: boolean }, R> {
  cerrada: () => E;
  /** Lo que falta o está mal, por campo, antes de molestar al servidor. */
  validar: (edicion: E) => Record<string, string>;
  /** Un resumen de lo que va a pasar, antes de enviar: si responde que no, no se envía y la ventana sigue abierta. */
  confirmar?: (edicion: E) => Promise<boolean>;
  enviar: (edicion: E) => Promise<R>;
  /** El aviso de éxito; puede depender de lo que respondió el servidor. */
  exito: (resultado: R) => string;
  alTerminar: (resultado: R) => Promise<void> | void;
}

type Enviar = ReturnType<typeof usarFormulario>['enviar'];

/** Manda la acción y devuelve lo que respondió el servidor, o `null` si falló (el formulario ya repartió el error). */
async function enviarConResultado<R>(enviar: Enviar, accion: () => Promise<R>): Promise<{ resultado: R } | null> {
  let respuesta: { resultado: R } | null = null;
  const bien = await enviar(async () => {
    respuesta = { resultado: await accion() };
  });
  return bien ? respuesta : null;
}

/** Revisa lo escrito y, si hace falta, pide confirmar; si algo está mal, deja los errores en el formulario. */
async function aprobada<E extends { abierta: boolean }, R>(
  opciones: OpcionesDeLaAccion<E, R>,
  actual: { edicion: E; errores: Ref<Record<string, string>> },
): Promise<boolean> {
  const problemas = opciones.validar(actual.edicion);
  if (Object.keys(problemas).length) {
    actual.errores.value = problemas;
    return false;
  }
  return !opciones.confirmar || opciones.confirmar(actual.edicion);
}

/**
 * Una acción que se hace desde una ventana: se abre con sus datos, valida antes de enviar, reparte los errores del
 * servidor por campo, avisa el éxito, cierra y deja que la pantalla se refresque.
 */
export function usarAccionConVentana<E extends { abierta: boolean }, R>(opciones: OpcionesDeLaAccion<E, R>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<E>(opciones.cerrada());

  const abrir = (nueva: E): void => {
    edicion.value = nueva;
    errores.value = {};
  };
  const cerrar = (): void => {
    edicion.value.abierta = false;
  };

  async function guardar(): Promise<void> {
    if (!(await aprobada(opciones, { edicion: edicion.value, errores }))) return;
    const respuesta = await enviarConResultado(enviar, () => opciones.enviar(edicion.value));
    if (!respuesta) return;
    avisos.exito(opciones.exito(respuesta.resultado));
    cerrar();
    await opciones.alTerminar(respuesta.resultado);
  }

  return { edicion, enviando, errores, abrir, cerrar, guardar };
}
