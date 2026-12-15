import { ref, type Ref } from 'vue';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { claveNueva } from '../pesos/captura-de-manga';
import type { ResultadoDeEdicion } from './resultado-de-edicion';

/** Cómo se arma una ventana de captura: qué abre, cómo se revisa, qué se envía y qué pasa al guardar. */
interface ConfiguracionDeVentana<E extends { abierta: boolean }, D, R> {
  cerrada: () => E;
  /** Revisa lo escrito; recibe la clave de captura del intento. */
  preparar: (edicion: E, clave: string) => ResultadoDeEdicion<D>;
  enviar: (datos: D) => Promise<R>;
  alGuardar: (respuesta: R, edicion: E) => Promise<void>;
}

type Formulario = ReturnType<typeof usarFormulario>;

/** Revisa lo escrito y lo envía; si sale bien, cierra la ventana y avisa. Los errores quedan por campo. */
async function guardarVentana<E extends { abierta: boolean }, D, R>(
  config: ConfiguracionDeVentana<E, D, R>,
  contexto: { edicion: Ref<E>; clave: string; formulario: Formulario },
): Promise<void> {
  const { edicion, clave, formulario } = contexto;
  const revisado = config.preparar(edicion.value, clave);
  if ('errores' in revisado) {
    formulario.errores.value = revisado.errores;
    return;
  }
  const respuestas: R[] = [];
  if (!(await formulario.enviar(async () => respuestas.push(await config.enviar(revisado.datos))))) return;
  const abierta = edicion.value;
  edicion.value = { ...abierta, abierta: false };
  await config.alGuardar(respuestas[0] as R, abierta);
}

/**
 * Una ventana que registra un evento: se abre con lo que se propone, revisa lo escrito antes de enviar y reparte los
 * errores del servidor por campo. La clave de captura es la misma en todos los reintentos de lo mismo, así que una caída
 * de la señal no duplica el registro.
 */
export function usarVentanaDeEvento<E extends { abierta: boolean }, D, R>(config: ConfiguracionDeVentana<E, D, R>) {
  const formulario = usarFormulario();
  const edicion = ref(config.cerrada()) as Ref<E>;
  let clave = claveNueva();

  function abrir(inicial: E): void {
    edicion.value = inicial;
    formulario.errores.value = {};
    clave = claveNueva();
  }

  return {
    edicion,
    enviando: formulario.enviando,
    errores: formulario.errores,
    abrir,
    guardar: () => guardarVentana(config, { edicion, clave, formulario }),
    cerrar: (): void => {
      edicion.value = { ...edicion.value, abierta: false };
    },
  };
}
