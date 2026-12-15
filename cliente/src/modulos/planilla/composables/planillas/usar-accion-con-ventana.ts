import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';

interface OpcionesDeLaAccion<E extends { abierta: boolean }, R> {
  cerrada: () => E;
  /** Lo que falta o está mal, por campo, antes de molestar al servidor. */
  validar: (edicion: E) => Record<string, string>;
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
    const problemas = opciones.validar(edicion.value);
    if (Object.keys(problemas).length) {
      errores.value = problemas;
      return;
    }
    const respuesta = await enviarConResultado(enviar, () => opciones.enviar(edicion.value));
    if (!respuesta) return;
    avisos.exito(opciones.exito(respuesta.resultado));
    cerrar();
    await opciones.alTerminar(respuesta.resultado);
  }

  return { edicion, enviando, errores, abrir, cerrar, guardar };
}
