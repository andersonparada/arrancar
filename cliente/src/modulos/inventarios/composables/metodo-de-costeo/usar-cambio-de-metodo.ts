import { contar } from '@/modulos/core/utilidades/contar';
import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiMetodoDeCosteo, type MetodoDeCosteo, type PoliticaDeCosteo } from '../../servicios/metodo-de-costeo.api';
import { fechaDeHoy } from '../compartido/fechas';
import {
  cambioDeMetodoVacio,
  erroresDelCambio,
  metodoAlQueSePasa,
  pedidoDelCambio,
  preguntaDeCambiar,
  textoDeCuandoRige,
  type EdicionDeCambioDeMetodo,
} from './edicion-de-cambio-de-metodo';

const avisoDeCambiado = (recalculados: number): string =>
  recalculados > 0
    ? `Método cambiado: se costearon de nuevo ${contar(recalculados, 'artículo', 'artículos')}.`
    : 'Método cambiado.';

/** Revisa, confirma con lo que va a pasar, guarda y avisa si se costeó de nuevo. */
function usarGuardadoDelCambio(
  edicion: Ref<EdicionDeCambioDeMetodo>,
  metodoNuevo: Ref<MetodoDeCosteo | null>,
  recargar: () => Promise<void>,
) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<void> {
    const metodo = metodoNuevo.value;
    errores.value = erroresDelCambio(edicion.value, fechaDeHoy());
    if (!metodo || Object.keys(errores.value).length > 0) return;
    const mensaje = preguntaDeCambiar(metodo, edicion.value.autorizacionSatFecha);
    const opciones = { titulo: 'Cambiar método de costeo', mensaje, textoConfirmar: 'Cambiar método' };
    if (!(await avisos.confirmar(opciones))) return;
    const pedido = pedidoDelCambio(edicion.value, metodo);
    let recalculados = 0;
    const accion = async () => (recalculados = (await apiMetodoDeCosteo.cambiar(pedido)).articulosRecalculados);
    if (!(await enviar(accion))) return;
    avisos.exito(avisoDeCambiado(recalculados));
    edicion.value = cambioDeMetodoVacio();
    await recargar();
  }

  return { enviando, errores, guardar };
}

/** Cambiar el método con la autorización de la SAT: el método al que se pasa, el formulario y el guardado. */
export function usarCambioDeMetodo(politica: Ref<PoliticaDeCosteo | null>, recargar: () => Promise<void>) {
  const edicion = ref(cambioDeMetodoVacio());
  const metodoNuevo = computed(() => (politica.value ? metodoAlQueSePasa(politica.value) : null));
  return {
    edicion,
    metodoNuevo,
    ...usarGuardadoDelCambio(edicion, metodoNuevo, recargar),
    cuandoRige: computed(() => textoDeCuandoRige(edicion.value.autorizacionSatFecha)),
    hoy: fechaDeHoy(),
  };
}
