import { computed, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiBandeja, type PorCompletar } from '../../servicios/bandeja.api';
import { apiCostos } from '../../servicios/costos.api';
import { datosDeSalida, edicionDeSalida, erroresDeSalida, type PedidoDeSalida } from './edicion-de-salida';
import { salidasPorCompletar, type SalidaPorCompletar } from './salidas-por-completar';

const NADA: PorCompletar = { descartes: [], costos: [], conceptos: [] };
const SIN_PEDIDO: PedidoDeSalida = {
  pideCausa: false,
  causaPropuesta: null,
  pideConcepto: false,
  conceptoPropuestoId: null,
  conceptos: [],
};

function mandar(salida: SalidaPorCompletar, datos: ReturnType<typeof datosDeSalida>) {
  return salida.tipo === 'descarte'
    ? apiBandeja.completar(salida.id, datos)
    : apiCostos.completarConcepto(salida.id, datos.conceptoDeGastoId ?? '');
}

/** La ventana para completar una salida. */
function usarVentanaDeCompletar(alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const salida = ref<SalidaPorCompletar | null>(null);
  const pedido = computed(() => salida.value?.pedido ?? SIN_PEDIDO);
  const edicion = ref(edicionDeSalida(SIN_PEDIDO));

  function abrir(elegida: SalidaPorCompletar): void {
    errores.value = {};
    edicion.value = edicionDeSalida(elegida.pedido);
    salida.value = elegida;
  }

  async function confirmar(): Promise<void> {
    const actual = salida.value;
    if (!actual) return;
    errores.value = erroresDeSalida(actual.pedido, edicion.value);
    if (Object.keys(errores.value).length > 0) return;
    if (!(await enviar(() => mandar(actual, datosDeSalida(actual.pedido, edicion.value))))) return;
    avisos.exito(`Completado: ${actual.titulo}.`);
    salida.value = null;
    await alTerminar();
  }

  return { salida, pedido, edicion, errores, enviando, abrir, confirmar, cerrar: () => (salida.value = null) };
}

/** Las salidas de la puente a las que les falta la causa o el concepto de gasto, y completarlas. */
export function usarPorCompletar() {
  const { datos, cargar } = usarCarga(
    () => apiBandeja.porCompletar(),
    NADA,
    'No se pudo ver lo que falta por completar.',
  );
  const salidas = computed(() => salidasPorCompletar(datos.value));
  const ventana = usarVentanaDeCompletar(cargar);
  return reactive({ salidas, cargar, ...ventana });
}
