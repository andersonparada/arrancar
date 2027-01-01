import { hayAlgoEscrito } from './algo-escrito';
import { computed, reactive, ref, watch, type Ref } from 'vue';
import { onBeforeRouteLeave, useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { TipoVigenteDeLaOperacion } from '@/modulos/core/utilidades/tipo-de-la-operacion';
import type { RetencionDeDocumento } from '../../servicios/documentos.api';
import type { RespuestaDeDocumento } from '../../servicios/registro-de-documentos.api';
import { ajustesIncompletos } from './ajustes-de-retenciones';
import { edicionVacia, pendientesDelRegistro, type EdicionDeDocumento } from './edicion-de-documento';
import { pendientesDeMoneda } from './moneda-del-documento';
import { erroresDeLineas, erroresDelEncabezado } from './errores-del-registro';
import { usarCatalogosDelRegistro } from './usar-catalogos-del-registro';
import { referenciaDeLaRuta } from './referencia-de-destino';
import { errorDeRegimenEnElTipo } from './tipo-propuesto';
import { usarEnvioDeDocumento } from './usar-envio-de-documento';
import { usarPagoDelRegistro } from '../pagos/usar-pago-del-registro';
import { usarPrecargaDesdeDte } from './usar-precarga-desde-dte';
import { usarProveedorDelDocumento } from './usar-proveedor-del-documento';
import { usarSugerenciasDeFacturasAnteriores } from './usar-sugerencias-de-facturas-anteriores';
import { usarVistaPreviaDeDocumento } from './usar-vista-previa-de-documento';

/** Si lo escrito se pierde al salir, pregunta antes (una vez registrado ya no hay nada que perder). */
function preguntarAntesDeSalir(edicion: EdicionDeDocumento, registrado: Ref<boolean>) {
  const avisos = usarAvisos();
  let inicial = JSON.stringify(edicion);
  onBeforeRouteLeave(async () => {
    if (registrado.value || JSON.stringify(edicion) === inicial || !hayAlgoEscrito(edicion)) return true;
    return avisos.confirmar({
      titulo: '¿Salir sin registrar?',
      mensaje: 'Lo que escribió en este documento se perderá.',
      textoConfirmar: 'Salir sin registrar',
      peligroso: true,
    });
  });
  /** Lo que llega ya escrito (de un DTE de la SAT) no cuenta como cambio del usuario. */
  return () => (inicial = JSON.stringify(edicion));
}

/**
 * Con una referencia (se llegó desde un fondo) el documento va a ese destino y no a otro: la referencia solo la entiende
 * su módulo. Fija el destino en cuanto está entre los activos y lo mantiene aunque el proveedor proponga otro.
 */
function usarDestinoFijado(edicion: EdicionDeDocumento, destinos: Ref<readonly string[]>): Ref<boolean> {
  const { referencia, destino } = referenciaDeLaRuta(useRoute().query);
  const fijado = ref(false);
  watch(
    [() => edicion.destino, destinos],
    () => {
      if (!referencia || !destino || !destinos.value.includes(destino)) return;
      fijado.value = true;
      if (edicion.destino !== destino) edicion.destino = destino;
    },
    { immediate: true },
  );
  return fijado;
}

/** Lo que el servidor propuso para la recepción y el período mientras el usuario no escribe los suyos. */
function usarPropuestas(edicion: EdicionDeDocumento, respuesta: Ref<RespuestaDeDocumento | null>) {
  const periodo = ref<string | null>(null);
  const fechaDeRecepcion = ref<string | null>(null);
  watch(respuesta, (nueva) => {
    if (!nueva) return;
    if (!edicion.periodo) periodo.value = nueva.documento.periodo.slice(0, 7);
    if (!edicion.fechaRecepcion) fechaDeRecepcion.value = nueva.documento.fechaRecepcion;
  });
  return { periodo, fechaDeRecepcion };
}

interface DatosDeLasCondiciones {
  edicion: EdicionDeDocumento;
  retenciones: Ref<RetencionDeDocumento[]>;
  catalogos: ReturnType<typeof usarCatalogosDelRegistro>;
  /** Lo que falta contestar del pago. */
  delPago: Ref<string[]>;
  /** Enviando el registro o trayendo los datos del DTE. */
  ocupado: Ref<boolean>;
}

/** Lo que falta para poder registrar, en palabras del usuario. */
function usarPendientes(
  { edicion, retenciones, delPago }: DatosDeLasCondiciones,
  sinDestinos: Ref<boolean>,
  tipo: Ref<TipoVigenteDeLaOperacion | null>,
) {
  return computed(() => {
    const faltan = [
      ...pendientesDelRegistro(edicion),
      ...pendientesDeMoneda(edicion.moneda, tipo.value, edicion.confirmarTipoAnterior),
      ...delPago.value,
    ];
    if (!edicion.destino && !sinDestinos.value) faltan.push('elegir el destino');
    if (ajustesIncompletos(edicion.ajustes, retenciones.value)) faltan.push('corregir el ajuste de retenciones');
    return faltan;
  });
}

/** Cuándo se puede registrar: nada pendiente, hay destino y no se está enviando ni trayendo datos del DTE. */
function usarCondiciones(datos: DatosDeLasCondiciones) {
  const { edicion, catalogos, ocupado } = datos;
  const sinDestinos = computed(() => catalogos.destinosCargados.value && catalogos.destinos.value.length === 0);
  const destinoFijado = usarDestinoFijado(edicion, catalogos.destinos);
  /** El tipo de cambio que rige para la moneda y la fecha de emisión (`null` en quetzales o si falta). */
  const tipoDeCambio = ref<TipoVigenteDeLaOperacion | null>(null);
  watch(
    () => edicion.moneda,
    () => (tipoDeCambio.value = null),
  );
  const pendientes = usarPendientes(datos, sinDestinos, tipoDeCambio);
  const puedeRegistrar = computed(() => pendientes.value.length === 0 && !sinDestinos.value && !ocupado.value);
  return { sinDestinos, destinoFijado, pendientes, puedeRegistrar, tipoDeCambio };
}

/** Los errores por campo, de la vista previa y del envío, repartidos entre el encabezado y las líneas. */
function usarErroresDelFormulario(edicion: EdicionDeDocumento, ...fuentes: Ref<Record<string, string>>[]) {
  const errores = computed(() => Object.assign({}, ...fuentes.map((fuente) => fuente.value)) as Record<string, string>);
  return {
    erroresDelEncabezado: computed(() => erroresDelEncabezado(errores.value)),
    erroresDeLineas: computed(() => erroresDeLineas(edicion.lineas, errores.value)),
  };
}

/** El problema a la vista, del envío o de la vista previa, y el error que deja en el campo del tipo. */
function usarProblemaDelFormulario(
  edicion: EdicionDeDocumento,
  envio: ReturnType<typeof usarEnvioDeDocumento>,
  previa: ReturnType<typeof usarVistaPreviaDeDocumento>,
) {
  const problema = computed(() => envio.problema.value ?? previa.problema.value);
  const delRegimen = computed(() => errorDeRegimenEnElTipo(problema.value, edicion.confirmarCambioDeRegimen));
  return { problema, delRegimen };
}

/** Las preguntas del pago, que nombran al proveedor escogido. */
function usarPagoConProveedor(
  edicion: EdicionDeDocumento,
  catalogos: ReturnType<typeof usarCatalogosDelRegistro>,
  previa: ReturnType<typeof usarVistaPreviaDeDocumento>['respuesta'],
) {
  const proveedor = () => catalogos.proveedores.value.find(({ id }) => id === edicion.proveedorId)?.nombre ?? '';
  return usarPagoDelRegistro({ edicion, previa, proveedor });
}

/** Todo el formulario de «Registrar factura»: lo escrito, los catálogos, la vista previa y el envío. */
export function usarRegistroDeDocumento() {
  const edicion = reactive(edicionVacia(new Date()));
  const catalogos = usarCatalogosDelRegistro();
  const previa = usarVistaPreviaDeDocumento(edicion);
  const envio = usarEnvioDeDocumento(edicion, previa.retenciones);
  const precarga = usarPrecargaDesdeDte(edicion, preguntarAntesDeSalir(edicion, envio.registrado));
  const { documentos } = usarProveedorDelDocumento({ edicion, ...catalogos, saltos: precarga.saltos });
  const { problema, delRegimen } = usarProblemaDelFormulario(edicion, envio, previa);
  const ocupado = computed(() => envio.enviando.value || precarga.cargando.value);
  const pago = usarPagoConProveedor(edicion, catalogos, previa.respuesta);
  const delPago = pago.pendientes;
  const condiciones = usarCondiciones({ edicion, retenciones: previa.retenciones, catalogos, ocupado, delPago });
  return {
    ...usarErroresDelFormulario(edicion, previa.errores, envio.errores, delRegimen),
    edicion,
    catalogos,
    documentos,
    ...usarSugerenciasDeFacturasAnteriores(edicion),
    previa,
    ...condiciones,
    propuestas: usarPropuestas(edicion, previa.respuesta),
    ...{ problema, precarga, enviando: envio.enviando, pago, erroresDelEnvio: envio.errores },
    registrar: () => (condiciones.puedeRegistrar.value ? envio.registrar() : undefined),
  };
}
