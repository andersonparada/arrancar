import { computed, reactive, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiBandeja, type Descarte, type LineaDeBandeja, type PropuestaDeGasto } from '../../servicios/bandeja.api';
import { datosDeSalida, edicionDeSalida, erroresDeSalida } from '../salidas/edicion-de-salida';
import { nombreDeLinea, textoDeDescarte } from './textos-de-bandeja';

/** Dice lo que se hizo y repite los avisos del servidor. */
function avisar(avisos: ReturnType<typeof usarAvisos>, hecho: string, resultado: Descarte | null) {
  avisos.exito(hecho);
  for (const aviso of resultado?.avisos ?? []) avisos.info(aviso);
}

const SIN_PROPUESTA: PropuestaDeGasto = {
  pideCausa: false,
  causaPropuesta: null,
  pideConcepto: false,
  conceptoPropuestoId: null,
  conceptos: [],
};

/** Lo que se escribe en la ventana de descarte, y lo que pide la línea según el servidor. */
function usarPedidoDeDescarte() {
  const avisos = usarAvisos();
  const linea = ref<LineaDeBandeja | null>(null);
  const motivo = ref('');
  const propuesta = ref<PropuestaDeGasto>(SIN_PROPUESTA);
  const edicion = ref(edicionDeSalida(SIN_PROPUESTA));
  const cargando = ref(false);

  async function pedir(porDescartar: LineaDeBandeja): Promise<void> {
    motivo.value = '';
    propuesta.value = SIN_PROPUESTA;
    edicion.value = edicionDeSalida(SIN_PROPUESTA);
    linea.value = porDescartar;
    cargando.value = true;
    try {
      propuesta.value = await apiBandeja.propuestaDeGasto(porDescartar.lineaId);
      edicion.value = edicionDeSalida(propuesta.value);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo preparar el descarte.');
      linea.value = null;
    } finally {
      cargando.value = false;
    }
  }

  return { linea, motivo, propuesta, edicion, cargando, pedir };
}

/** Descartar la línea con su motivo y, si se piden, su causa y su concepto de gasto. */
function usarDescarteDeLinea(alDescartar: (linea: LineaDeBandeja) => void) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const pedido = usarPedidoDeDescarte();
  const { linea, motivo, propuesta, edicion } = pedido;
  const texto = computed(() => (linea.value ? textoDeDescarte(linea.value, propuesta.value.pideCausa) : ''));

  async function confirmar(): Promise<boolean> {
    const actual = linea.value;
    if (!actual) return false;
    errores.value = erroresDeSalida(propuesta.value, edicion.value);
    if (Object.keys(errores.value).length > 0) return false;
    let resultado: Descarte | null = null;
    const datos = { motivo: motivo.value.trim(), ...datosDeSalida(propuesta.value, edicion.value) };
    if (!(await enviar(async () => (resultado = await apiBandeja.descartar(actual.lineaId, datos))))) return false;
    avisar(avisos, `Se descartó la ${nombreDeLinea(actual)}.`, resultado);
    alDescartar(actual);
    linea.value = null;
    return true;
  }

  async function pedir(porDescartar: LineaDeBandeja): Promise<void> {
    errores.value = {};
    await pedido.pedir(porDescartar);
  }

  return { ...pedido, texto, errores, enviando, pedir, confirmar, cerrar: () => (linea.value = null) };
}

/**
 * Descartar una línea (con motivo y la explicación de qué pasa con el libro) y devolverla a la bandeja. El servidor
 * no lista las descartadas, así que las de esta sesión se guardan aquí para poder deshacer un descarte equivocado.
 */
export function usarDescartes(alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();
  const descartadas = ref<LineaDeBandeja[]>([]);
  const descarte = usarDescarteDeLinea((linea) => (descartadas.value = [...descartadas.value, linea]));

  async function devolver(deVuelta: LineaDeBandeja): Promise<void> {
    let resultado: Descarte | null = null;
    if (!(await enviar(async () => (resultado = await apiBandeja.devolver(deVuelta.lineaId))))) return;
    avisar(avisos, `La ${nombreDeLinea(deVuelta)} volvió a la bandeja.`, resultado);
    descartadas.value = descartadas.value.filter((descartada) => descartada.lineaId !== deVuelta.lineaId);
    await alCambiar();
  }

  async function confirmar(): Promise<void> {
    if (await descarte.confirmar()) await alCambiar();
  }

  return reactive({ ...descarte, descartadas, devolver, confirmar });
}
