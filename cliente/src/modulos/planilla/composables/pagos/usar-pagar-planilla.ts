import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPlanillas } from '../../servicios/planillas.api';
import { apiRetiros } from '../../servicios/retiros.api';
import type { Retiro } from '../../servicios/pagos.tipos';
import { usarNombresDePlanilla } from '../planillas/usar-nombres-de-planilla';
import { diaPorGuardar, paraAnotarHoy } from './anotar-hoy';
import { usarClaveDeIntento } from './clave-de-intento';
import { usarBloqueoDelPago } from './usar-bloqueo-del-pago';
import {
  avisoDeExcesoEnElRetiro,
  edicionDePagoVacia,
  formasDisponibles,
  type FormaDeEleccion,
  problemasDelPago,
  type EdicionDePago,
} from './edicion-de-pago';
import { avisoDelDiaDePago, resumenDelPago, type DatosDelResumen } from './resumen-del-pago';
import { enviarElPago, type ResultadoDelPago } from './enviar-pago';
import { unicaOpcion } from './opciones-de-medios';
import { alternarRecibo, buscarPorNombre, recibosPorPagar, totalDeLosElegidos } from './seleccion-de-recibos';
import { usarMediosDePago } from './usar-medios-de-pago';

const SIN_RETIROS: Retiro[] = [];

/** La planilla y sus recibos, y los retiros abiertos de los que se puede repartir. */
function usarDatosParaPagar(planillaId: string, bancosActivo: boolean) {
  const planilla = usarCarga(() => apiPlanillas.obtener(planillaId), null, 'No se pudo cargar la planilla.');
  const recibos = usarCarga(() => apiPlanillas.recibos(planillaId), [], 'No se pudieron cargar los recibos.');
  const retiros = usarCarga(
    () => (bancosActivo ? apiRetiros.listar('abierto').catch(() => SIN_RETIROS) : Promise.resolve(SIN_RETIROS)),
    SIN_RETIROS,
    'No se pudieron cargar los retiros.',
  );
  return { planilla, recibos, retiros };
}

type Datos = ReturnType<typeof usarDatosParaPagar>;

/** Elegir los recibos que se pagan: todos los pendientes de entrada, con buscador y atajos. */
function usarEleccionDeRecibos(datos: Datos, edicion: { value: EdicionDePago }) {
  const busqueda = ref('');
  const pendientes = computed(() => recibosPorPagar(datos.recibos.datos.value));
  watch(pendientes, (lista) => (edicion.value.recibos = lista.map((r) => r.id)), { once: true });
  return {
    busqueda,
    pendientes,
    visibles: computed(() => buscarPorNombre(pendientes.value, busqueda.value)),
    total: computed(() => totalDeLosElegidos(pendientes.value, edicion.value.recibos)),
    alternar: (id: string) => (edicion.value.recibos = alternarRecibo(edicion.value.recibos, id)),
    todos: () => (edicion.value.recibos = pendientes.value.map((r) => r.id)),
    ninguno: () => (edicion.value.recibos = []),
  };
}

type Medios = ReturnType<typeof usarMediosDePago>;

/** Lo que se escribe: la forma de entrada (o el retiro con que se llegó) y la cuenta o chequera si solo hay una. */
function usarEdicionDelPago(formas: FormaDeEleccion[], medios: Medios) {
  const retiroDeEntrada = String(useRoute().query.retiro ?? '');
  const edicion = ref<EdicionDePago>({
    ...edicionDePagoVacia(retiroDeEntrada ? 'retiro' : formas[0]!, []),
    retiroId: retiroDeEntrada,
  });
  watch(
    () => [medios.opcionesDeCuentas.value.length, medios.opcionesDeChequeras.value.length],
    () => {
      edicion.value.cuentaBancariaId ||= unicaOpcion(medios.opcionesDeCuentas.value);
      edicion.value.chequeraId ||= unicaOpcion(medios.opcionesDeChequeras.value);
    },
    { immediate: true },
  );
  return edicion;
}

/** La pregunta de sí o no con el resumen de lo que va a pasar. */
function confirmarElPago(edicion: EdicionDePago, datos: DatosDelResumen): Promise<boolean> {
  return usarAvisos().confirmar({
    titulo: 'Confirmar el pago',
    mensaje: resumenDelPago(edicion, datos),
    textoConfirmar: 'Pagar',
  });
}

interface ContextoDelEnvio {
  edicion: Ref<EdicionDePago>;
  resumen: () => DatosDelResumen;
  alTerminar: () => Promise<void>;
}

/** Lo que, al cambiar, hace que un rechazo ya no venga al caso. */
const loQueSePaga = ({ forma, recibos }: EdicionDePago) => [forma, recibos.join()];

/** Paga con la clave de este intento y, si sale bien, refresca lo que quedó por pagar. */
function usarEnvioDelPago(contexto: ContextoDelEnvio) {
  const { enviando, errores, enviar } = usarFormulario();
  const claves = usarClaveDeIntento();
  const resultado = ref<ResultadoDelPago | null>(null);
  const { edicion } = contexto;
  const { bloqueo, rechazo, porLaFecha, vigilar } = usarBloqueoDelPago(() => loQueSePaga(edicion.value));

  async function pagar(): Promise<boolean> {
    errores.value = problemasDelPago(edicion.value, contexto.resumen().primerDia);
    if (Object.keys(errores.value).length > 0) return false;
    if (!(await confirmarElPago(edicion.value, contexto.resumen()))) return false;
    const clave = claves.para(edicion.value);
    const bien = await enviar(() =>
      vigilar(async () => {
        resultado.value = await enviarElPago(edicion.value, clave);
      }),
    );
    if (!bien) return false;
    claves.olvidar();
    await contexto.alTerminar();
    edicion.value = { ...edicion.value, recibos: [], constancias: {}, referencia: '', ...SIN_FECHAS };
    return true;
  }

  const hoy = ofertaDeAnotarHoy({ edicion, porLaFecha, pagar });
  return { enviando, errores, resultado, bloqueo, rechazo, pagar, ...hoy };
}

/** Tras un rechazo por la fecha: con fecha de hoy y el día escrito como día de entrega. Si no sale, queda como estaba. */
function ofertaDeAnotarHoy(envio: {
  edicion: Ref<EdicionDePago>;
  porLaFecha: Ref<boolean>;
  pagar: () => Promise<boolean>;
}) {
  const { edicion, porLaFecha, pagar } = envio;
  return {
    diaDeEntrega: computed(() => (porLaFecha.value ? diaPorGuardar(edicion.value) : '')),
    async anotarHoy(): Promise<void> {
      const antes = edicion.value;
      edicion.value = paraAnotarHoy(antes);
      if (!(await pagar())) edicion.value = antes;
    },
  };
}

const SIN_FECHAS = { fecha: '', fechaDeEntrega: '' };

/** Después de ver el resultado, se vuelve a la lista con todos los que faltan elegidos. */
function nuevoPago(resultado: Ref<ResultadoDelPago | null>, eleccion: { todos: () => void }): void {
  resultado.value = null;
  eleccion.todos();
}

/** Vuelve a traer lo que cambió al pagar: los recibos pagados, el estado de la planilla y lo que queda de los retiros. */
async function recargarTodo(datos: Datos): Promise<void> {
  await Promise.all([datos.recibos.cargar(), datos.planilla.cargar(), datos.retiros.cargar()]);
}

/** El aviso de que lo que se reparte pasa de lo que queda del retiro elegido, si es el caso. */
function excesoDelRetiro(datos: Datos, actual: { edicion: EdicionDePago; total: number | null }): string | null {
  if (actual.edicion.forma !== 'retiro') return null;
  const retiro = datos.retiros.datos.value.find((r) => r.id === actual.edicion.retiroId);
  return avisoDeExcesoEnElRetiro(actual.total, retiro?.disponible ?? null);
}

const periodoDe = ({ planilla }: Datos) => ({
  desde: planilla.datos.value?.desde ?? '',
  hasta: planilla.datos.value?.hasta ?? '',
});

/** Lo que conviene mirar antes de pagar y no impide el pago. */
function avisosAntesDePagar(datos: Datos, actual: { edicion: Ref<EdicionDePago>; total: () => number | null }) {
  const { edicion, total } = actual;
  return {
    excesoDelRetiro: computed(() => excesoDelRetiro(datos, { edicion: edicion.value, total: total() })),
    entregaAntesDelFin: computed(() => avisoDelDiaDePago(edicion.value, periodoDe(datos))),
  };
}

/** Lo que la pantalla muestra tal cual vino. */
function resumenDeLaPantalla(datos: Datos) {
  return {
    planilla: datos.planilla.datos,
    retiros: datos.retiros.datos,
    cargando: computed(() => datos.planilla.cargando.value || datos.recibos.cargando.value),
  };
}

/** Pagar una planilla aprobada: elegir recibos y forma, confirmar con un resumen y ver los avisos del servidor. */
export function usarPagarPlanilla(planillaId: string) {
  const medios = usarMediosDePago();
  const datos = usarDatosParaPagar(planillaId, medios.bancosActivo);
  const formas = formasDisponibles(medios.bancosActivo, medios.conDineroGuardado);
  const edicion = usarEdicionDelPago(formas, medios);
  const eleccion = usarEleccionDeRecibos(datos, edicion);
  const envio = usarEnvioDelPago({
    edicion,
    resumen: () => datosDelResumen(edicion.value, { datos, medios, total: eleccion.total.value }),
    alTerminar: () => recargarTodo(datos),
  });
  return {
    ...envio,
    ...resumenDeLaPantalla(datos),
    formas,
    medios,
    edicion,
    eleccion,
    nombreDelGrupo: usarNombresDePlanilla().nombreDelGrupo,
    ...avisosAntesDePagar(datos, { edicion, total: () => eleccion.total.value }),
    nuevoPago: () => nuevoPago(envio.resultado, eleccion),
  };
}

/** Lo que la confirmación necesita además de lo escrito. */
function datosDelResumen(
  edicion: EdicionDePago,
  actual: { datos: Datos; medios: Medios; total: number | null },
): DatosDelResumen {
  const { datos, medios, total } = actual;
  const medio = nombreDelMedio(edicion, { medios, retiros: datos.retiros.datos.value });
  const planilla = datos.planilla.datos.value;
  const laAprobo = !!planilla?.aprobadaPor && planilla.aprobadaPor === medios.usuarioId;
  const { desde: primerDia, hasta: ultimoDia } = periodoDe(datos);
  return { total, medio, primerDia, ultimoDia, laAprobo };
}

/** El nombre de la cuenta, la chequera o el retiro de donde sale el dinero, para el resumen. */
function nombreDelMedio(edicion: EdicionDePago, catalogos: { medios: Medios; retiros: Retiro[] }): string {
  if (edicion.forma === 'retiro') {
    const retiro = catalogos.retiros.find((r) => r.id === edicion.retiroId);
    return retiro ? `${numeroConAnio(retiro.numero, retiro.anio)} (custodio ${retiro.custodio})` : 'el retiro';
  }
  const opciones =
    edicion.forma === 'transferencia' ? catalogos.medios.opcionesDeCuentas : catalogos.medios.opcionesDeChequeras;
  const id = edicion.forma === 'transferencia' ? edicion.cuentaBancariaId : edicion.chequeraId;
  return opciones.value.find((o) => o.valor === id)?.texto.split(' · ')[0] ?? 'la cuenta elegida';
}
