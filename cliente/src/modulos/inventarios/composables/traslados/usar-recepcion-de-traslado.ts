import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiTraslados } from '../../servicios/traslados.api';
import { datosDeRecepcion, erroresDeRecepcion, recepcionNueva, resumenDeRecepcion } from './edicion-de-traslado';

/** El traslado que se va a recibir: con su número y destino se le dice al usuario qué va a pasar. */
export interface TrasladoPorRecibir {
  documentoId: string;
  numero: number;
  destino: string;
}

/**
 * Recibir un traslado en tránsito, desde la lista o desde su ficha: una ventana con la fecha (hoy por omisión) y una
 * nota, que dice que la mercadería entra completa. Al aceptarla el servidor, avisa y deja que la pantalla se refresque.
 */
export function usarRecepcionDeTraslado(alTerminar: () => Promise<void> | void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(recepcionNueva());
  const traslado = ref<TrasladoPorRecibir | null>(null);

  const resumen = computed(() => (traslado.value ? resumenDeRecepcion(traslado.value, edicion.value.fecha) : ''));

  function abrir(porRecibir: TrasladoPorRecibir): void {
    errores.value = {};
    traslado.value = porRecibir;
    edicion.value = { ...recepcionNueva(), abierta: true };
  }

  const cerrar = (): void => void (edicion.value.abierta = false);

  async function guardar(): Promise<void> {
    if (!traslado.value) return;
    errores.value = erroresDeRecepcion(edicion.value);
    if (Object.keys(errores.value).length) return;
    const { documentoId, numero, destino } = traslado.value;
    if (!(await enviar(() => apiTraslados.recibir(documentoId, datosDeRecepcion(edicion.value))))) return;
    cerrar();
    avisos.exito(`Traslado n.º ${numero} recibido en «${destino}».`);
    await alTerminar();
  }

  return { edicion, traslado, resumen, enviando, errores, abrir, cerrar, guardar };
}
