import { ref } from 'vue';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiCaja } from '../servicios/caja.api';
import type { DevolucionPedidaDeVenta } from '../servicios/devoluciones-de-venta.api';
import type { AccionAutorizable } from '../servicios/tipos-de-caja';
import type { CobroDirectoPorAutorizar } from '../servicios/tipos-de-cobro-directo';
import type { SolicitudDeCorreccionDeDeposito } from '../servicios/tipos-de-depositos';
import type { SolicitudDeDevolucion } from '../servicios/tipos-de-saldos';

/** Lo que se autoriza: la operación, para que la autorización sirva solo para ella. */
export interface OperacionPorAutorizar {
  cajaId: string;
  accion: AccionAutorizable;
  monto: string | null;
  /** La calcula cada operación; en una devolución la calcula el servidor con `devolucion`. */
  hashDeOperacion?: string | undefined;
  /** La devolución tal como se va a registrar. */
  devolucion?: SolicitudDeDevolucion | undefined;
  correccionDeDeposito?: SolicitudDeCorreccionDeDeposito & { depositoId: string };
  devolucionDeVenta?: (DevolucionPedidaDeVenta & { ventaId: string }) | undefined;
  rebajaDeVenta?: { ventaId: string };
  /** El cobro directo tal como se va a registrar. */
  cobroDirecto?: CobroDirectoPorAutorizar | undefined;
  /** Qué va a pasar, en una frase para quien autoriza. */
  resumen: string;
  /** Los datos que escribe el servidor para quien autoriza. */
  detalle?: string | undefined;
  /** Quien pide puede autorizarse (el dueño): su usuario, ya escrito; solo falta otra vez la contraseña. */
  propia?: string | undefined;
}

/** Quien pidió la acción cerró la ventana sin que otra persona autorizara. */
export class AutorizacionCancelada extends Error {
  constructor() {
    super('Se canceló: falta la autorización de otra persona.');
  }
}

const credencialesVacias = () => ({ usuario: '', contrasena: '' });

function crearEstado() {
  return {
    abierta: ref(false),
    operacion: ref<OperacionPorAutorizar | null>(null),
    edicion: ref(credencialesVacias()),
    mensaje: ref(''),
    enviando: ref(false),
  };
}

/** Pide la autorización con lo escrito: el id, o `null` si el servidor la negó (y deja su mensaje a la vista). */
async function conceder(estado: ReturnType<typeof crearEstado>): Promise<string | null> {
  const { operacion, edicion, mensaje, enviando } = estado;
  if (!operacion.value || enviando.value) return null;
  enviando.value = true;
  mensaje.value = '';
  try {
    // Lo que es solo para la pantalla no viaja.
    const { resumen: _resumen, detalle: _detalle, propia: _propia, ...pedido } = operacion.value;
    return (await apiCaja.autorizar({ ...pedido, ...edicion.value })).autorizacionId;
  } catch (error) {
    mensaje.value = error instanceof Error ? error.message : 'No se pudo comprobar la autorización. Intente de nuevo.';
    return null;
  } finally {
    enviando.value = false;
  }
}

/**
 * Pide a otra persona que autorice con su usuario y contraseña (no abre su sesión). `pedir` abre la ventana y devuelve
 * el id de la autorización, de un solo uso y de pocos minutos; o `null` si se cerró sin autorizar.
 */
export function usarAutorizacion() {
  const estado = crearEstado();
  let terminar: ((autorizacionId: string | null) => void) | null = null;

  function cerrarCon(autorizacionId: string | null): void {
    estado.abierta.value = false;
    estado.edicion.value = credencialesVacias();
    terminar?.(autorizacionId);
    terminar = null;
  }

  function pedir(operacion: OperacionPorAutorizar): Promise<string | null> {
    estado.operacion.value = operacion;
    estado.edicion.value = { ...credencialesVacias(), usuario: operacion.propia ?? '' };
    estado.mensaje.value = '';
    estado.abierta.value = true;
    return new Promise((resolver) => (terminar = resolver));
  }

  async function autorizar(): Promise<void> {
    const autorizacionId = await conceder(estado);
    if (autorizacionId) cerrarCon(autorizacionId);
  }

  return { ...estado, pedir, autorizar, cancelar: () => cerrarCon(null) };
}

export type Autorizacion = ReturnType<typeof usarAutorizacion>;

/** Con estos códigos el servidor dice que la operación la tiene que autorizar otra persona. */
const PIDEN_AUTORIZACION = [
  'autorizacion_requerida',
  'devolucion_directa_sin_segunda_persona',
  'devolucion_requiere_otra_persona',
  'cobro_directo_sin_segunda_persona',
];

/**
 * Hace el intento sin autorización; si el servidor dice que la pide, la solicita a otra persona y repite el intento con
 * ella. Así el cliente no adivina cuándo hace falta: lo dice el servidor (topes, retiros, anulaciones).
 * @throws AutorizacionCancelada si nadie autorizó.
 */
export async function conAutorizacion<T>(
  intentar: (autorizacionId: string | null) => Promise<T>,
  pedir: (rechazo: ErrorApi) => Promise<string | null>,
): Promise<T> {
  let rechazo: ErrorApi;
  try {
    return await intentar(null);
  } catch (error) {
    if (!(error instanceof ErrorApi) || !PIDEN_AUTORIZACION.includes(error.codigo)) throw error;
    rechazo = error;
  }
  const autorizacionId = await pedir(rechazo);
  if (!autorizacionId) throw new AutorizacionCancelada();
  return intentar(autorizacionId);
}
