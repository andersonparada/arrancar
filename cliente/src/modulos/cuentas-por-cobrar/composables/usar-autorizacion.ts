import { ref } from 'vue';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiCaja } from '../servicios/caja.api';
import type { AccionAutorizable } from '../servicios/tipos-de-caja';

/** Lo que se autoriza: la operación, para que la autorización sirva solo para ella. */
export interface OperacionPorAutorizar {
  cajaId: string;
  accion: AccionAutorizable;
  monto: string | null;
  hashDeOperacion: string;
  /** Qué va a pasar, en una frase para quien autoriza. */
  resumen: string;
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
    const { cajaId, accion, monto, hashDeOperacion } = operacion.value;
    const { usuario, contrasena } = edicion.value;
    return (await apiCaja.autorizar({ cajaId, accion, monto, hashDeOperacion, usuario, contrasena })).autorizacionId;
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
    estado.edicion.value = credencialesVacias();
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

/**
 * Hace el intento sin autorización; si el servidor dice que la pide, la solicita a otra persona y repite el intento con
 * ella. Así el cliente no adivina cuándo hace falta: lo dice el servidor (topes, retiros, anulaciones).
 * @throws AutorizacionCancelada si nadie autorizó.
 */
export async function conAutorizacion<T>(
  intentar: (autorizacionId: string | null) => Promise<T>,
  pedir: () => Promise<string | null>,
): Promise<T> {
  try {
    return await intentar(null);
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.codigo !== 'autorizacion_requerida') throw error;
  }
  const autorizacionId = await pedir();
  if (!autorizacionId) throw new AutorizacionCancelada();
  return intentar(autorizacionId);
}
