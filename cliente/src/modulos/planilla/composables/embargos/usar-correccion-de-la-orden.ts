import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { Descuento, DescuentoConAdvertencias } from '../../servicios/descuentos.api';
import { apiEmbargos, type ResolucionDeLaOrden } from '../../servicios/embargos.api';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { mostrarAdvertencias } from '../descuentos/avisos-de-descuentos';
import { edicionDe } from '../descuentos/edicion-de-descuento';
import {
  entregaPorEnviar,
  erroresDeLaCorreccion,
  mensajeDeLaCorreccion,
  oficioPorEnviar,
  partesDeLaOrden,
  recepcionPorEnviar,
  resumenDeLaCorreccion,
  type CorreccionDeLaOrden,
} from './correccion-de-la-orden';
import { FALTA_QUE_TRAE } from './edicion-del-oficio';
import { ENLACE_A_LA_BANDEJA, QUEDA_POR_AUTORIZAR, quedaPorAutorizar } from './resultado-por-autorizar';

export interface VentanaDeCorreccion extends CorreccionDeLaOrden {
  descuento: Descuento;
  persona: string;
  resoluciones: ResolucionDeLaOrden[];
}

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

const ENVIOS = {
  oficio: (id: string, c: CorreccionDeLaOrden) => apiEmbargos.completarOficio(id, oficioPorEnviar(c)),
  recepcion: (id: string, c: CorreccionDeLaOrden) => apiEmbargos.corregirRecepcion(id, recepcionPorEnviar(c)),
  entrega: (id: string, c: CorreccionDeLaOrden) => apiEmbargos.cambiarEntrega(id, entregaPorEnviar(c)),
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
  avisos.exito(mensajeDeLaCorreccion(parte, advertencias), enlace);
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

/** Corregir por partes el oficio, la recepción o la entrega de una orden, también si ya se aplicó. */
export function usarCorreccionDeLaOrden({ nombreDe, recargar }: Contexto) {
  const ventana = ref<VentanaDeCorreccion | null>(null);
  const guardado = usarGuardado(ventana, recargar);

  async function abrir(descuento: Descuento): Promise<void> {
    guardado.errores.value = {};
    const persona = nombreDe(descuento.trabajadorId) || 'la persona';
    const libre = partesDeLaOrden(descuento).find(({ bloqueo }) => bloqueo === null)!;
    ventana.value = {
      ...{ descuento, persona, parte: libre.valor, motivo: '', resolucionId: null, resoluciones: [] },
      edicion: edicionDe(descuento, persona),
    };
    // La resolución es opcional: si no se puede traer la lista, se corrige sin nombrarla.
    const resumen = await apiEmbargos.resoluciones(descuento.id).catch(() => null);
    if (ventana.value?.descuento.id === descuento.id) ventana.value.resoluciones = resumen?.resoluciones ?? [];
  }

  const cerrar = () => (ventana.value = null);
  return { ventana, ...guardado, abrir, cerrar };
}
