import { ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDescuentos, type Descuento, type DescuentoConAdvertencias } from '../../servicios/descuentos.api';
import { apiEmbargos, type ResolucionDeLaOrden } from '../../servicios/embargos.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { mostrarAdvertencias } from '../descuentos/avisos-de-descuentos';
import { edicionDe } from '../descuentos/edicion-de-descuento';
import {
  entregaEnElOficio,
  entregaPorEnviar,
  erroresDeLaCorreccion,
  mensajeDeLaCorreccion,
  oficioPorEnviar,
  partesDeLaOrden,
  recepcionPorEnviar,
  resumenDeLaCorreccion,
  type CorreccionDeLaOrden,
  type ParteDeLaOrden,
} from './correccion-de-la-orden';
import { correccionDeClase } from './correccion-de-clase';
import { correccionDeLoQuePide } from './correccion-de-lo-que-se-retiene';
import { FALTA_QUE_TRAE } from './edicion-del-oficio';
import { ENLACE_A_LA_BANDEJA, QUEDA_POR_AUTORIZAR, quedaPorAutorizar } from './resultado-por-autorizar';

export interface VentanaDeCorreccion extends CorreccionDeLaOrden {
  persona: string;
  resoluciones: ResolucionDeLaOrden[];
}

const SIN_ESCRIBIR = {
  motivo: '',
  resolucionId: null,
  documentoDeRespaldo: '',
  quePaso: null,
  indemnizacion: null,
} as const;

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

/** La entrega que no se ve se lee al guardar: otra persona pudo autorizar un cambio con la ventana abierta. */
async function enviarOficio(id: string, correccion: CorreccionDeLaOrden) {
  const descuento = entregaEnElOficio(correccion.descuento) ? correccion.descuento : await apiDescuentos.obtener(id);
  return apiEmbargos.completarOficio(id, oficioPorEnviar({ ...correccion, descuento }));
}

const ENVIOS = {
  oficio: enviarOficio,
  recepcion: (id: string, c: CorreccionDeLaOrden) => apiEmbargos.corregirRecepcion(id, recepcionPorEnviar(c)),
  entrega: (id: string, c: CorreccionDeLaOrden) => apiEmbargos.cambiarEntrega(id, entregaPorEnviar(c)),
  lo_que_pide: (id: string, c: CorreccionDeLaOrden) => apiEmbargos.corregirLoQuePide(id, correccionDeLoQuePide(c)),
  clase: (id: string, c: CorreccionDeLaOrden) => apiEmbargos.corregirClase(id, correccionDeClase(c)),
};

async function enviarPreguntando(actual: VentanaDeCorreccion): Promise<DescuentoConAdvertencias> {
  try {
    return await ENVIOS[actual.parte](actual.descuento.id, actual);
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === FALTA_QUE_TRAE) {
      actual.edicion.expedientePreguntado = actual.edicion.expediente;
    }
    throw error;
  }
}

function avisar(
  avisos: ReturnType<typeof usarAvisos>,
  parte: CorreccionDeLaOrden['parte'],
  { advertencias }: DescuentoConAdvertencias,
): void {
  const enlace = quedaPorAutorizar(advertencias) ? ENLACE_A_LA_BANDEJA : undefined;
  const mensaje = mensajeDeLaCorreccion(parte, advertencias);
  if (mensaje) avisos.exito(mensaje, enlace);
  mostrarAdvertencias(
    avisos,
    advertencias?.filter(({ codigo }) => codigo !== QUEDA_POR_AUTORIZAR),
  );
}

function usarGuardado(ventana: Ref<VentanaDeCorreccion | null>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<void> {
    const actual = ventana.value;
    if (!actual) return;
    const { persona, descuento } = actual;
    const fechaDeAntes = descuento.fechaDeNotificacion;
    errores.value = erroresDeLaCorreccion(actual, { fechaDeAntes, hoy: fechaDeHoy() });
    if (Object.keys(errores.value).length) return avisos.error('Revise los campos marcados.');
    const mensaje = resumenDeLaCorreccion(actual, { persona, fechaDeAntes });
    if (!(await avisos.confirmar({ titulo: 'Corregir datos de la orden', mensaje }))) return;
    let respuesta: DescuentoConAdvertencias | undefined;
    if (!(await enviar(async () => (respuesta = await enviarPreguntando(actual))))) return;
    avisar(avisos, actual.parte, respuesta!);
    ventana.value = null;
    await recargar();
  }

  return { enviando, errores, guardar };
}

/** Lo escrito en una parte no pasa a otra: al cambiar de parte se vuelve a lo guardado. */
function usarParteLimpia(ventana: Ref<VentanaDeCorreccion | null>, errores: Ref<Record<string, string>>): void {
  watch(
    () => ventana.value?.parte,
    () => {
      const actual = ventana.value;
      if (!actual) return;
      const edicion = edicionDe(actual.descuento, actual.persona);
      Object.assign(actual, { edicion, ...SIN_ESCRIBIR });
      errores.value = {};
    },
  );
}

/** La orden como está hoy en el servidor: la de la lista puede llevar rato traída. `null` si no se pudo. */
async function traerOrden(avisos: ReturnType<typeof usarAvisos>, id: string): Promise<Descuento | null> {
  try {
    return await apiDescuentos.obtener(id);
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo traer la orden. Intente de nuevo.');
    return null;
  }
}

/** La parte pedida si hoy se puede; si no, la primera que se puede. */
function ventanaPara(descuento: Descuento, persona: string, pedida?: ParteDeLaOrden): VentanaDeCorreccion {
  const libres = partesDeLaOrden(descuento).filter(({ bloqueo }) => bloqueo === null);
  const parte = (libres.find(({ valor }) => valor === pedida) ?? libres[0]!).valor;
  return {
    ...{ descuento, persona, parte, ...SIN_ESCRIBIR, resoluciones: [] },
    edicion: edicionDe(descuento, persona),
  };
}

/** Corregir por partes el oficio, la recepción, la entrega o lo que se retiene de una orden, también si ya se aplicó. */
export function usarCorreccionDeLaOrden({ nombreDe, recargar }: Contexto) {
  const avisos = usarAvisos();
  const ventana = ref<VentanaDeCorreccion | null>(null);
  const guardado = usarGuardado(ventana, recargar);
  usarParteLimpia(ventana, guardado.errores);

  let abriendo = false;

  async function abrir(elegido: Descuento, parte?: ParteDeLaOrden): Promise<void> {
    if (abriendo) return;
    abriendo = true;
    guardado.errores.value = {};
    const descuento = await traerOrden(avisos, elegido.id);
    abriendo = false;
    if (!descuento) return;
    ventana.value = ventanaPara(descuento, nombreDe(descuento.trabajadorId) || 'la persona', parte);
    // La resolución es opcional: si no se puede traer la lista, se corrige sin nombrarla.
    const resumen = await apiEmbargos.resoluciones(descuento.id).catch(() => null);
    if (ventana.value?.descuento.id === descuento.id) ventana.value.resoluciones = resumen?.resoluciones ?? [];
  }

  const cerrar = () => (ventana.value = null);
  return { ventana, ...guardado, abrir, cerrar };
}
